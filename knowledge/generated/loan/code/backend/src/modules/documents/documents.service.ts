/**
 * Implements: TC-13, LON-F05, LON-F11, BRL-15, BRL-16, BRL-17, API-17, API-18, API-19, SEC-06
 * Document upload with signature check, replace with history, list and download.
 * The multer middleware already wrote the file under a random name; this service verifies the content
 * signature and deletes the file again when it is rejected (a rejected file is never stored).
 */
import { Errors } from '../../common/errors';
import { matchesSignature } from '../../common/fileTypes';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { FileStore } from '../../adapters/ports';
import type { ApplicationsService } from '../applications/applications.service';
import type { AuditService } from '../audit/audit.service';
import { DOC_TYPES, type DocType, type DocumentRow, type DocumentView } from './documents.types';
import type { DocumentsRepository } from './documents.repository';

export interface UploadedFile {
  originalname: string;
  filename: string;
  mimetype: string;
  size: number;
}

const toView = (d: DocumentRow): DocumentView => ({
  id: d.id,
  docType: d.docType,
  originalName: d.originalName,
  mimeType: d.mimeType,
  sizeBytes: d.sizeBytes,
  isCurrent: d.isCurrent,
  uploadedBy: d.uploadedBy,
  createdAt: d.createdAt,
});

export class DocumentsService {
  constructor(
    private readonly repo: DocumentsRepository,
    private readonly applications: ApplicationsService,
    private readonly files: FileStore,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  list(applicationId: number, user: AuthUser): DocumentView[] {
    this.applications.getVisible(applicationId, user);
    return this.repo.list(applicationId).filter((d) => d.docType !== 'EDD' || user.role !== 'SALES_OFFICER').map(toView);
  }

  /** Common upload path for API-18 (mandatory documents) and API-24 (EDD). */
  private store(applicationId: number, docType: DocType, file: UploadedFile, user: AuthUser): DocumentView {
    if (!matchesSignature(file.originalname, this.files.head(file.filename, 8))) {
      this.files.remove(file.filename);
      throw Errors.unsupportedFileType(['pdf', 'png', 'jpg', 'jpeg']);
    }
    try {
      return this.transaction(() => {
        const nowIso = this.now().toISOString();
        const replacing = this.repo.countCurrent(applicationId, docType) > 0;
        const id = this.repo.insert({
          applicationId, docType, originalName: file.originalname.slice(0, 200), storedName: file.filename,
          mimeType: file.mimetype.toLowerCase(), sizeBytes: file.size, uploadedBy: user.id, createdAt: nowIso,
        });
        this.repo.supersede(applicationId, docType, id);
        // Audit carries the file name and type only, never the content (SEC-08).
        this.audit.record({
          entityType: 'DOCUMENT', entityId: id, applicationId, action: replacing ? 'REPLACED' : 'UPLOADED', actorId: user.id,
          changes: `docType: ${docType}\nfile: ${file.originalname.slice(0, 200)}`,
        });
        return toView(this.repo.find(applicationId, id) as DocumentRow);
      });
    } catch (err) {
      this.files.remove(file.filename);
      throw err;
    }
  }

  upload(applicationId: number, docTypeRaw: unknown, file: UploadedFile, user: AuthUser): DocumentView {
    try {
      const docType = String(docTypeRaw ?? '') as DocType;
      if (!DOC_TYPES.includes(docType) || docType === 'EDD') {
        throw Errors.validation('Invalid document type', [{ field: 'docType', issue: 'Must be KTP, NPWP, EMPLOYMENT_LETTER, PAYSLIP or BANK_STATEMENT' }]);
      }
      const app = this.applications.getVisible(applicationId, user);
      if (user.role !== 'SALES_OFFICER' || app.ownerId !== user.id) throw Errors.forbidden('Only the owning Sales Officer can upload documents');
      if (app.status !== 'DRAFT' && app.status !== 'RETURNED') {
        throw Errors.invalidTransition(`Documents cannot be changed in status ${app.status}`);
      }
      return this.store(applicationId, docType, file, user);
    } catch (err) {
      this.files.remove(file.filename);
      throw err;
    }
  }

  /** EDD document: only the EDD Officer assigned to the open EDD task (BRL-30). */
  uploadEdd(applicationId: number, file: UploadedFile, user: AuthUser, hasOpenEddTask: boolean): DocumentView {
    try {
      this.applications.getVisible(applicationId, user);
      if (!hasOpenEddTask) throw Errors.forbidden('You have no open EDD task for this application');
      return this.store(applicationId, 'EDD', file, user);
    } catch (err) {
      this.files.remove(file.filename);
      throw err;
    }
  }

  download(applicationId: number, docId: number, user: AuthUser): { content: Buffer; fileName: string; mimeType: string } {
    this.applications.getVisible(applicationId, user);
    const doc = this.repo.find(applicationId, docId);
    if (!doc) throw Errors.notFound('Document', docId);
    return { content: this.files.read(doc.storedName), fileName: doc.originalName, mimeType: doc.mimeType };
  }

  hasEddDocument(applicationId: number): boolean {
    return this.repo.countCurrent(applicationId, 'EDD') > 0;
  }
}
