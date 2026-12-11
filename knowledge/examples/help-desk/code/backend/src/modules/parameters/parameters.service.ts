/**
 * Runtime business parameters (admin-editable, audited).
 * Definitions (type, bounds, default) are code; current values live in the database.
 */
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import { AuditActions } from '../audit/audit.types';
import type { ParametersRepository } from './parameters.repository';
import { ParameterKeys, type ParameterDefinition, type ParameterKey, type SystemParameter } from './parameters.types';

export const PARAMETER_DEFINITIONS: Readonly<Record<ParameterKey, ParameterDefinition>> = {
  [ParameterKeys.AUTO_ASSIGN_ENABLED]: {
    valueType: 'BOOLEAN',
    defaultValue: 'false',
    description: 'Automatically assign new tickets to the agent with the fewest open tickets (round-robin on ties).',
  },
  [ParameterKeys.MAX_OPEN_TICKETS_PER_AGENT]: {
    valueType: 'INTEGER',
    defaultValue: '5',
    min: 1,
    max: 50,
    description: 'Maximum open tickets (ASSIGNED, IN_PROGRESS, ON_HOLD, REOPENED) an agent may hold.',
  },
  [ParameterKeys.REOPEN_WINDOW_DAYS]: {
    valueType: 'INTEGER',
    defaultValue: '7',
    min: 1,
    max: 90,
    description: 'Number of days after resolution during which the requester may reopen a ticket.',
  },
};

const isKnownKey = (key: string): key is ParameterKey => Object.prototype.hasOwnProperty.call(PARAMETER_DEFINITIONS, key);

/** Validates and normalises a raw value for a parameter definition. Returns the canonical string. */
export function normaliseParameterValue(def: ParameterDefinition, raw: string): string {
  const value = raw.trim();
  switch (def.valueType) {
    case 'BOOLEAN': {
      const lower = value.toLowerCase();
      if (lower !== 'true' && lower !== 'false') {
        throw Errors.validation('Invalid parameter value', [{ field: 'value', issue: 'Must be true or false' }]);
      }
      return lower;
    }
    case 'INTEGER': {
      if (!/^-?\d+$/.test(value)) {
        throw Errors.validation('Invalid parameter value', [{ field: 'value', issue: 'Must be a whole number' }]);
      }
      const n = Number(value);
      if ((def.min !== undefined && n < def.min) || (def.max !== undefined && n > def.max)) {
        throw Errors.validation('Invalid parameter value', [{ field: 'value', issue: `Must be between ${def.min} and ${def.max}` }]);
      }
      return String(n);
    }
    default:
      return value;
  }
}

export class ParametersService {
  constructor(
    private readonly repo: ParametersRepository,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  async list(): Promise<SystemParameter[]> {
    return this.repo.findAll();
  }

  /** Typed getters used by other services (synchronous so they can run inside transactions). */
  getBoolean(key: ParameterKey): boolean {
    return this.rawValue(key) === 'true';
  }

  getInteger(key: ParameterKey): number {
    return Number(this.rawValue(key));
  }

  async update(key: string, rawValue: string, actor: AuthUser): Promise<SystemParameter> {
    if (!isKnownKey(key)) throw Errors.notFound('System parameter', key);
    const definition = PARAMETER_DEFINITIONS[key];
    const value = normaliseParameterValue(definition, rawValue);

    return this.transaction(() => {
      const current = this.repo.findByKey(key);
      const now = this.now().toISOString();
      if (!current) {
        this.repo.upsert({ key, value, valueType: definition.valueType, description: definition.description, updatedBy: actor.id, updatedAt: now });
      } else if (current.value !== value) {
        this.repo.updateValue(key, value, actor.id, now);
      } else {
        return current; // no change -> no audit row
      }
      this.audit.record({
        entityType: 'SYSTEM_PARAMETER',
        entityId: key,
        action: AuditActions.UPDATED,
        actorId: actor.id,
        remarks: `${key}: ${current?.value ?? '(unset)'} -> ${value}`,
      });
      return this.repo.findByKey(key)!;
    });
  }

  /** Inserts missing parameters with their default values (used by seeding). */
  ensureDefaults(): void {
    const now = this.now().toISOString();
    for (const [key, def] of Object.entries(PARAMETER_DEFINITIONS)) {
      if (!this.repo.findByKey(key)) {
        this.repo.upsert({ key, value: def.defaultValue, valueType: def.valueType, description: def.description, updatedBy: null, updatedAt: now });
      }
    }
  }

  private rawValue(key: ParameterKey): string {
    return this.repo.findByKey(key)?.value ?? PARAMETER_DEFINITIONS[key].defaultValue;
  }
}
