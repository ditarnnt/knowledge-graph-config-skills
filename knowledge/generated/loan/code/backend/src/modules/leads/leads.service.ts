/**
 * Implements: TC-11, LON-F02, LON-F03, BRL-05, BRL-06, BRL-07, BRL-08, BRL-09, API-06, API-07, API-08, API-09
 * Lead file upload (parse, validate rows, load valid rows), lead list scoped by owner, rejected-row CSV.
 */
import { toCsv } from '../../common/csv';
import { Errors } from '../../common/errors';
import { toPageResult } from '../../common/http';
import { maskTail } from '../../common/mask';
import type { AuthUser, Clock, PageResult } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import type { ApplicationsService } from '../applications/applications.service';
import { LEAD_MAX_ROWS, checkHeader, parseCsv, validateLeadRow, type RawLeadRow } from './leads.rules';
import type { LeadsRepository } from './leads.repository';
import type { LeadRow, LeadView, RejectedRow, UploadResult } from './leads.types';

const toView = (l: LeadRow): LeadView => ({
  id: l.id,
  fullName: l.fullName,
  nationalId: maskTail(l.nationalId),
  mobilePhone: maskTail(l.mobilePhone),
  employerName: l.employerName,
  status: l.status,
  applicationId: l.applicationId,
  ownerId: l.ownerId,
  createdAt: l.createdAt,
});

export class LeadsService {
  constructor(
    private readonly repo: LeadsRepository,
    private readonly applications: ApplicationsService,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  upload(fileName: string, content: Buffer, actor: AuthUser): UploadResult {
    const rows = parseCsv(content.toString('utf8'));
    const headerError = checkHeader(rows[0]);
    if (headerError) throw Errors.validation('The file is refused', [{ field: 'file', issue: headerError }]);
    const data = rows.slice(1);
    if (data.length === 0) throw Errors.validation('The file is refused', [{ field: 'file', issue: 'The file has no data rows' }]);
    if (data.length > LEAD_MAX_ROWS) throw Errors.validation('The file is refused', [{ field: 'file', issue: `At most ${LEAD_MAX_ROWS} rows are allowed` }]);

    return this.transaction(() => {
      const nowIso = this.now().toISOString();
      const seen = new Set<string>();
      const rejected: RejectedRow[] = [];
      const valid: RawLeadRow[] = [];
      data.forEach((cells, i) => {
        const raw: RawLeadRow = {
          row: i + 2,
          fullName: cells[0] ?? '',
          nationalId: cells[1] ?? '',
          mobilePhone: cells[2] ?? '',
          employerName: cells[3] ?? '',
        };
        let reason = validateLeadRow(raw);
        const nid = raw.nationalId.trim();
        if (!reason && (seen.has(nid) || this.repo.existsOpenByNationalId(nid))) reason = 'Duplicate lead';
        if (reason) {
          rejected.push({ row: raw.row, fullName: raw.fullName, nationalId: raw.nationalId, mobilePhone: raw.mobilePhone, employerName: raw.employerName, reason });
        } else {
          seen.add(nid);
          valid.push(raw);
        }
      });
      const uploadId = this.repo.insertUpload(
        { fileName, uploadedBy: actor.id, totalRows: data.length, loadedRows: valid.length, rejectedRows: rejected.length, rejectedDetail: JSON.stringify(rejected) },
        nowIso,
      );
      for (const v of valid) {
        this.repo.insertLead(
          { uploadId, ownerId: actor.id, fullName: v.fullName.trim(), nationalId: v.nationalId.trim(), mobilePhone: v.mobilePhone.trim(), employerName: v.employerName.trim() },
          nowIso,
        );
      }
      this.audit.record({
        entityType: 'LEAD', entityId: uploadId, action: 'UPLOADED', actorId: actor.id,
        changes: `file: ${fileName}\nloaded: ${valid.length}\nrejected: ${rejected.length}`,
      });
      return { uploadId, fileName, totalRows: data.length, loadedRows: valid.length, rejectedRows: rejected.length, rejected };
    });
  }

  list(query: { q?: string; status?: string; page: number; pageSize: number }, actor: AuthUser): PageResult<LeadView> {
    const ownerId = actor.role === 'SALES_OFFICER' ? actor.id : undefined;
    const { items, total } = this.repo.list({ ownerId, q: query.q, status: query.status }, query);
    return toPageResult(items.map(toView), total, query);
  }

  rejectedCsv(uploadId: number, actor: AuthUser): string {
    const upload = this.repo.findUpload(uploadId);
    if (!upload || (actor.role === 'SALES_OFFICER' && upload.uploadedBy !== actor.id)) throw Errors.notFound('Upload', uploadId);
    const rejected = JSON.parse(upload.rejectedDetail) as RejectedRow[];
    return toCsv(
      ['row', 'full_name', 'national_id', 'mobile_phone', 'employer_name', 'reason'],
      rejected.map((r) => [r.row, r.fullName, r.nationalId, r.mobilePhone, r.employerName, r.reason]),
    );
  }

  /** Creates a Draft application pre-filled from the lead (BRL-09). */
  startApplication(leadId: number, actor: AuthUser): { applicationId: number; applicationNo: string } {
    return this.transaction(() => {
      const lead = this.repo.findById(leadId);
      if (!lead || lead.ownerId !== actor.id) throw Errors.notFound('Lead', leadId);
      if (lead.status === 'APPLIED') throw Errors.conflict('This lead already has an application');
      const created = this.applications.create(actor, lead.id, {
        fullName: lead.fullName,
        nationalId: lead.nationalId,
        mobilePhone: lead.mobilePhone,
        employerName: lead.employerName,
      });
      this.repo.markApplied(lead.id, created.id);
      this.audit.record({
        entityType: 'LEAD', entityId: lead.id, applicationId: created.id, action: 'STATUS_CHANGED', actorId: actor.id,
        changes: 'status: NEW -> APPLIED',
      });
      return { applicationId: created.id, applicationNo: created.applicationNo };
    });
  }
}
