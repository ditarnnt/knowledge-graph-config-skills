/**
 * Ticket categories (reference data). Business rules:
 *  - code and name are unique (name case-insensitive) -> CONFLICT
 *  - code is immutable once created
 *  - a category referenced by tickets cannot be deleted -> CONFLICT (deactivate instead)
 *  - only ADMIN sees inactive categories
 * Every change is audited.
 */
import { Errors } from '../../common/errors';
import type { AuthUser, Clock } from '../../common/types';
import { isUniqueViolation, type TransactionRunner } from '../../db/connection';
import type { AuditService } from '../audit/audit.service';
import { AuditActions } from '../audit/audit.types';
import type { CategoriesRepository } from './categories.repository';
import type { CreateCategoryBody, UpdateCategoryBody } from './categories.schema';
import type { Category } from './categories.types';

export class CategoriesService {
  constructor(
    private readonly repo: CategoriesRepository,
    private readonly audit: AuditService,
    private readonly transaction: TransactionRunner,
    private readonly now: Clock,
  ) {}

  async list(includeInactive: boolean, actor: AuthUser): Promise<Category[]> {
    return this.repo.findAll(includeInactive && actor.role === 'ADMIN');
  }

  async getById(id: number): Promise<Category> {
    return this.getOrThrow(id);
  }

  async create(input: CreateCategoryBody, actor: AuthUser): Promise<Category> {
    try {
      return this.transaction(() => {
        if (this.repo.findByCode(input.code)) {
          throw Errors.conflict('Category code already exists', [{ field: 'code', issue: 'Must be unique' }]);
        }
        if (this.repo.findByName(input.name)) {
          throw Errors.conflict('Category name already exists', [{ field: 'name', issue: 'Must be unique' }]);
        }
        const id = this.repo.insert(input, this.now().toISOString());
        this.audit.record({
          entityType: 'CATEGORY',
          entityId: id,
          action: AuditActions.CREATED,
          actorId: actor.id,
          remarks: `Created category ${input.code}`,
        });
        return this.getOrThrow(id);
      });
    } catch (err) {
      // Defence in depth: a concurrent insert may still hit the UNIQUE constraint.
      if (isUniqueViolation(err)) throw Errors.conflict('Category code or name already exists');
      throw err;
    }
  }

  async update(id: number, changes: UpdateCategoryBody, actor: AuthUser): Promise<Category> {
    try {
      return this.transaction(() => {
        const current = this.getOrThrow(id);
        if (changes.name && changes.name.toLowerCase() !== current.name.toLowerCase()) {
          const clash = this.repo.findByName(changes.name);
          if (clash && clash.id !== id) {
            throw Errors.conflict('Category name already exists', [{ field: 'name', issue: 'Must be unique' }]);
          }
        }
        this.repo.update(id, changes, this.now().toISOString());
        const changedFields = Object.keys(changes).filter((k) => changes[k as keyof UpdateCategoryBody] !== undefined);
        this.audit.record({
          entityType: 'CATEGORY',
          entityId: id,
          action: AuditActions.UPDATED,
          actorId: actor.id,
          remarks: `Updated fields: ${changedFields.join(', ')}`,
        });
        return this.getOrThrow(id);
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw Errors.conflict('Category name already exists');
      throw err;
    }
  }

  async delete(id: number, actor: AuthUser): Promise<void> {
    this.transaction(() => {
      const current = this.getOrThrow(id);
      const usage = this.repo.countTickets(id);
      if (usage > 0) {
        throw Errors.conflict(`Category is used by ${usage} ticket(s); deactivate it instead`, [
          { field: 'id', issue: 'Category is in use' },
        ]);
      }
      this.repo.delete(id);
      this.audit.record({
        entityType: 'CATEGORY',
        entityId: id,
        action: AuditActions.DELETED,
        actorId: actor.id,
        remarks: `Deleted category ${current.code}`,
      });
    });
  }

  /** Used by the tickets service: returns an ACTIVE category or throws VALIDATION_ERROR. */
  requireActive(id: number): Category {
    const category = this.repo.findById(id);
    if (!category || !category.isActive) {
      throw Errors.validation('Invalid category', [{ field: 'categoryId', issue: 'Unknown or inactive category' }]);
    }
    return category;
  }

  private getOrThrow(id: number): Category {
    const category = this.repo.findById(id);
    if (!category) throw Errors.notFound('Category', id);
    return category;
  }
}
