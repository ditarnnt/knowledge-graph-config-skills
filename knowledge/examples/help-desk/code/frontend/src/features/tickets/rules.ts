/**
 * Client-side validation that mirrors backend/src/modules/tickets/tickets.schema.ts (TICKET_RULES).
 * The server remains the source of truth - its VALIDATION_ERROR details are shown as well.
 */
import type { TicketStatus } from '../../api/types';

export const TICKET_RULES = { titleMin: 5, titleMax: 120, descriptionMin: 10, descriptionMax: 2000, remarksMax: 500 } as const;

export interface TicketFormValues {
  title: string;
  description: string;
  categoryId: string;
  priority: string;
}

export type TicketFormErrors = Partial<Record<keyof TicketFormValues, string>>;

export function validateTicketForm(values: TicketFormValues): TicketFormErrors {
  const errors: TicketFormErrors = {};
  const title = values.title.trim();
  const description = values.description.trim();
  if (title.length < TICKET_RULES.titleMin) errors.title = `Must be at least ${TICKET_RULES.titleMin} characters`;
  else if (title.length > TICKET_RULES.titleMax) errors.title = `Must be at most ${TICKET_RULES.titleMax} characters`;
  if (description.length < TICKET_RULES.descriptionMin) errors.description = `Must be at least ${TICKET_RULES.descriptionMin} characters`;
  else if (description.length > TICKET_RULES.descriptionMax) errors.description = `Must be at most ${TICKET_RULES.descriptionMax} characters`;
  if (!values.categoryId) errors.categoryId = 'Required';
  return errors;
}

/** Button labels for workflow actions (target status -> verb). */
export const TRANSITION_LABELS: Record<TicketStatus, string> = {
  NEW: 'Reset',
  ASSIGNED: 'Assign',
  IN_PROGRESS: 'Start / resume work',
  ON_HOLD: 'Put on hold',
  RESOLVED: 'Resolve',
  CLOSED: 'Close ticket',
  REJECTED: 'Reject',
  REOPENED: 'Reopen',
};
