/**
 * Implements: TC-22, LON-F12, LON-F25, LON-F30, BRL-30, BRL-55, API-53, API-54, API-55, API-56, API-57, SEC-13
 * Verification strategy table and COP checklist items. Every change is audited with old and new values.
 */
import { Errors } from '../../common/errors';
import { VERIFICATION_TYPES, type AuthUser } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import type { SettingsRepository } from './settings.repository';
import type { CopItem, Requirement, StrategyRow } from './settings.types';

export const DEFAULT_SEGMENT = 'CORPORATE_CLIENT';

export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
  ) {}

  /** Inserts the default strategy and COP items into an empty database (seed and first start). */
  ensureDefaults(): void {
    if (this.repo.strategy().length === 0) {
      const defaults: Record<string, Requirement> = {
        DOCUMENT: 'REQUIRED', INCOME: 'REQUIRED', PHONE: 'REQUIRED', SLIK: 'REQUIRED', SITE: 'OPTIONAL', OTHER: 'OPTIONAL',
      };
      for (const type of VERIFICATION_TYPES) this.repo.upsertStrategy(DEFAULT_SEGMENT, type, defaults[type]);
    }
    if (this.repo.countCop() === 0) {
      for (const label of [
        'Signed credit agreement is on file',
        'Applicant identity checked against the ID card',
        'Insurance order letter is attached',
        'Loan amount and tenor match the approved structure',
        'Disbursement account details are confirmed',
      ]) this.repo.insertCop(label);
    }
  }

  strategy(): StrategyRow[] {
    return this.repo.strategy(DEFAULT_SEGMENT);
  }

  updateStrategy(type: string, requirement: Requirement, actor: AuthUser): StrategyRow[] {
    if (!(VERIFICATION_TYPES as readonly string[]).includes(type)) throw Errors.notFound('Verification type', type);
    return this.transaction(() => {
      const before = this.repo.strategyRow(DEFAULT_SEGMENT, type)?.requirement ?? '-';
      this.repo.upsertStrategy(DEFAULT_SEGMENT, type, requirement);
      this.audit.record({
        entityType: 'SETTING', entityId: `strategy:${type}`, action: 'PARAMETER_CHANGED', actorId: actor.id,
        changes: `${type}: ${before} -> ${requirement}`,
      });
      return this.strategy();
    });
  }

  copItems(): CopItem[] {
    return this.repo.copItems();
  }

  addCop(label: string, actor: AuthUser): CopItem {
    return this.transaction(() => {
      const id = this.repo.insertCop(label.trim());
      this.audit.record({ entityType: 'SETTING', entityId: `cop:${id}`, action: 'CREATED', actorId: actor.id, changes: `label: - -> ${label.trim()}` });
      return this.repo.copItem(id) as CopItem;
    });
  }

  updateCop(id: number, patch: { label?: string; sortOrder?: number; isActive?: boolean }, actor: AuthUser): CopItem {
    return this.transaction(() => {
      const before = this.repo.copItem(id);
      if (!before) throw Errors.notFound('COP item', id);
      const next = {
        label: patch.label?.trim() ?? before.label,
        sortOrder: patch.sortOrder ?? before.sortOrder,
        isActive: patch.isActive ?? before.isActive,
      };
      this.repo.updateCop(id, next);
      const changes: string[] = [];
      if (before.label !== next.label) changes.push(`label: ${before.label} -> ${next.label}`);
      if (before.sortOrder !== next.sortOrder) changes.push(`sortOrder: ${before.sortOrder} -> ${next.sortOrder}`);
      if (before.isActive !== next.isActive) changes.push(`isActive: ${before.isActive} -> ${next.isActive}`);
      this.audit.record({ entityType: 'SETTING', entityId: `cop:${id}`, action: 'UPDATED', actorId: actor.id, changes: changes.join('\n') || null });
      return this.repo.copItem(id) as CopItem;
    });
  }
}
