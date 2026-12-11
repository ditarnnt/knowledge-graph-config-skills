/**
 * Implements: TC-13, TC-26, LON-F05, LON-F11, ENT-06
 */
import { BaseRepository } from '../../db/base';
import { toBool } from '../../db/sql';
import type { DocType, DocumentRow } from './documents.types';

type Db = Omit<DocumentRow, 'isCurrent'> & { isCurrent: number };
const toRow = (r: Db): DocumentRow => ({ ...r, isCurrent: toBool(r.isCurrent) });

export class DocumentsRepository extends BaseRepository {
  insert(d: Omit<DocumentRow, 'id' | 'isCurrent'>): number {
    return this.run(
      `INSERT INTO application_documents (application_id, doc_type, original_name, stored_name, mime_type, size_bytes, uploaded_by, is_current, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      d.applicationId, d.docType, d.originalName, d.storedName, d.mimeType, d.sizeBytes, d.uploadedBy, d.createdAt,
    ).id;
  }

  /** Marks the earlier files of the same type as history (BRL-17). */
  supersede(applicationId: number, docType: DocType, exceptId: number): void {
    this.run(
      'UPDATE application_documents SET is_current = 0 WHERE application_id = ? AND doc_type = ? AND id <> ?',
      applicationId, docType, exceptId,
    );
  }

  list(applicationId: number): DocumentRow[] {
    return this.all<Db>('SELECT * FROM application_documents WHERE application_id = ? ORDER BY id DESC', applicationId).map(toRow);
  }

  find(applicationId: number, docId: number): DocumentRow | undefined {
    const r = this.one<Db>('SELECT * FROM application_documents WHERE application_id = ? AND id = ?', applicationId, docId);
    return r ? toRow(r) : undefined;
  }

  currentTypes(applicationId: number): DocType[] {
    return this.all<{ docType: DocType }>(
      'SELECT DISTINCT doc_type FROM application_documents WHERE application_id = ? AND is_current = 1',
      applicationId,
    ).map((r) => r.docType);
  }

  countCurrent(applicationId: number, docType: DocType): number {
    return this.scalar(
      'SELECT COUNT(*) FROM application_documents WHERE application_id = ? AND doc_type = ? AND is_current = 1',
      applicationId, docType,
    );
  }
}
