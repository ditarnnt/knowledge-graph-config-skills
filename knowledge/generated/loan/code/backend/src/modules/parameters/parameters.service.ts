/**
 * Implements: TC-22, LON-F30, LON-F34, BRL-64, BRL-65, API-51, API-52
 * Typed, bounded business parameters. Definitions are in code, values in the database. A change applies
 * from then on and is audited as "KEY: old -> new". Stored results keep a snapshot (BRL-65).
 */
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import type { TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import { DAY_CODES, PARAMETER_DEFINITIONS } from './parameters.definitions';
import type { ParametersRepository } from './parameters.repository';
import { CREDIT_PARAM_KEYS, type CreditParams, type ParameterRow } from './parameters.types';

export { PARAMETER_DEFINITIONS };

export interface WorkTime {
  workDays: string[];
  startMinutes: number;
  endMinutes: number;
}

const HOURS_RE = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/;

export function parseWorkHours(value: string): { start: number; end: number } | null {
  const m = HOURS_RE.exec(value);
  if (!m) return null;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (Number(m[1]) > 23 || Number(m[3]) > 24 || Number(m[2]) > 59 || Number(m[4]) > 59 || start >= end) return null;
  return { start, end };
}

export class ParametersService {
  constructor(
    private readonly repo: ParametersRepository,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  /** Inserts every parameter that is missing with its code default (idempotent). */
  ensureDefaults(): void {
    const nowIso = this.now().toISOString();
    for (const [key, def] of Object.entries(PARAMETER_DEFINITIONS)) {
      this.repo.insertIfMissing(
        { key, value: def.defaultValue, valueType: def.valueType, minValue: def.min, maxValue: def.max, description: def.description, updatedAt: nowIso },
        null,
      );
    }
  }

  list(): ParameterRow[] {
    return this.repo.list();
  }

  private raw(key: string): string {
    const row = this.repo.find(key);
    if (row) return row.value;
    const def = PARAMETER_DEFINITIONS[key];
    if (!def) throw Errors.internal(`Unknown parameter ${key}`);
    return def.defaultValue;
  }

  int(key: string): number {
    return Number.parseInt(this.raw(key), 10);
  }

  num(key: string): number {
    return Number.parseFloat(this.raw(key));
  }

  text(key: string): string {
    return this.raw(key);
  }

  /** Values used by TOB, limit and tier calculations (stored as a snapshot with the result). */
  creditParams(): CreditParams {
    const out: Record<string, number> = {};
    for (const key of CREDIT_PARAM_KEYS) out[key] = this.num(key);
    return out as unknown as CreditParams;
  }

  workTime(): WorkTime {
    const hours = parseWorkHours(this.text('WORK_HOURS')) ?? { start: 480, end: 1020 };
    return {
      workDays: this.text('WORK_DAYS').split(',').map((d) => d.trim().toUpperCase()).filter(Boolean),
      startMinutes: hours.start,
      endMinutes: hours.end,
    };
  }

  /** Validates a new value against the type and bounds of the definition. */
  private validate(key: string, value: string): string {
    const def = PARAMETER_DEFINITIONS[key];
    if (!def) throw Errors.notFound('Parameter', key);
    const fail = (issue: string) => Errors.validation('Invalid parameter value', [{ field: 'value', issue }]);
    const text = value.trim();
    if (def.valueType === 'TEXT') {
      if (key === 'WORK_DAYS') {
        const days = text.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean);
        if (days.length === 0 || days.some((d) => !(DAY_CODES as readonly string[]).includes(d))) {
          throw fail('Use a comma separated subset of MON,TUE,WED,THU,FRI,SAT,SUN');
        }
        return [...new Set(days)].join(',');
      }
      if (key === 'WORK_HOURS' && !parseWorkHours(text)) throw fail('Use HH:MM-HH:MM with start before end');
      return text;
    }
    if (!/^-?\d+(\.\d+)?$/.test(text)) throw fail('Must be a number');
    const n = Number(text);
    if (def.valueType === 'INTEGER' && !Number.isInteger(n)) throw fail('Must be a whole number');
    if (def.min !== null && n < def.min) throw fail(`Must be at least ${def.min}`);
    if (def.max !== null && n > def.max) throw fail(`Must be at most ${def.max}`);
    return def.valueType === 'DECIMAL' ? String(n) : String(Math.trunc(n));
  }

  update(key: string, value: string, actor: AuthUser): ParameterRow {
    const clean = this.validate(key, value);
    return this.transaction(() => {
      const before = this.raw(key);
      this.repo.update(key, clean, actor.id, this.now().toISOString());
      this.audit.record({
        entityType: 'PARAMETER',
        entityId: key,
        action: 'PARAMETER_CHANGED',
        actorId: actor.id,
        changes: `${key}: ${before} -> ${clean}`,
      });
      return this.repo.find(key) as ParameterRow;
    });
  }
}
