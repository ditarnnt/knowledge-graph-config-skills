/**
 * Implements: TC-12, TC-08, DEC-010
 * Who performs a status change: a signed-in user, the System (scheduler, automatic rules) or the Applicant
 * (one-time offer link). Used by the workflow map and by audit / history rows.
 */
import type { AuthUser, Role } from './types';

export type ActorRole = Role | 'SYSTEM' | 'APPLICANT';

export interface Actor {
  /** null = System / Applicant (no user row). */
  id: number | null;
  role: ActorRole;
}

export const SYSTEM_ACTOR: Actor = { id: null, role: 'SYSTEM' };
export const APPLICANT_ACTOR: Actor = { id: null, role: 'APPLICANT' };

export const actorOf = (user: AuthUser): Actor => ({ id: user.id, role: user.role });
