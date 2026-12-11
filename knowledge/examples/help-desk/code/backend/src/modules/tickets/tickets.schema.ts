/** Request schemas for the tickets API. Limits here are the business validation rules. */
import { z } from 'zod';
import { csvEnumQuery, paginationQuery, searchQuery, sortQuery } from '../../common/http';
import { PRIORITIES } from '../../common/types';
import { MANUAL_TRANSITION_TARGETS } from './tickets.workflow';
import { TICKET_SORT_FIELDS, TICKET_STATUSES } from './tickets.types';

export const TICKET_RULES = {
  titleMin: 5,
  titleMax: 120,
  descriptionMin: 10,
  descriptionMax: 2000,
  remarksMax: 500,
} as const;

export const createTicketBody = z.object({
  title: z
    .string({ required_error: 'Required' })
    .trim()
    .min(TICKET_RULES.titleMin, `Must be at least ${TICKET_RULES.titleMin} characters`)
    .max(TICKET_RULES.titleMax, `Must be at most ${TICKET_RULES.titleMax} characters`),
  description: z
    .string({ required_error: 'Required' })
    .trim()
    .min(TICKET_RULES.descriptionMin, `Must be at least ${TICKET_RULES.descriptionMin} characters`)
    .max(TICKET_RULES.descriptionMax, `Must be at most ${TICKET_RULES.descriptionMax} characters`),
  categoryId: z.coerce.number({ required_error: 'Required', invalid_type_error: 'Required' }).int().positive('Required'),
  /** Optional - defaults to the category's default priority. */
  priority: z.enum(PRIORITIES).optional(),
});
export type CreateTicketBody = z.infer<typeof createTicketBody>;

const ticketFilterQuery = {
  ...searchQuery,
  sort: sortQuery(TICKET_SORT_FIELDS, '-createdAt'),
  status: csvEnumQuery(TICKET_STATUSES).optional(),
  priority: csvEnumQuery(PRIORITIES).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  assigneeId: z.coerce.number().int().positive().optional(),
  requesterId: z.coerce.number().int().positive().optional(),
  unassigned: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  overdue: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
};

export const listTicketsQuery = z.object({ ...paginationQuery, ...ticketFilterQuery });
export type ListTicketsQuery = z.infer<typeof listTicketsQuery>;

export const exportTicketsQuery = z.object(ticketFilterQuery);
export type ExportTicketsQuery = z.infer<typeof exportTicketsQuery>;

const remarks = z.string().trim().max(TICKET_RULES.remarksMax, `Must be at most ${TICKET_RULES.remarksMax} characters`).optional();

export const transitionBody = z.object({
  toStatus: z.enum(MANUAL_TRANSITION_TARGETS),
  remarks,
});
export type TransitionBody = z.infer<typeof transitionBody>;

export const assignBody = z.object({
  assigneeId: z.coerce.number().int().positive(),
  remarks,
});
export type AssignBody = z.infer<typeof assignBody>;
