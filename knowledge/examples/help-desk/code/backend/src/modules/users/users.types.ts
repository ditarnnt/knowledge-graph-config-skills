import type { Role } from '../../common/types';

/** Public representation of a user - never contains the password hash. */
export interface User {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

/** Only the auth module may read credentials. */
export interface UserCredentials {
  id: number;
  fullName: string;
  role: Role;
  isActive: boolean;
  passwordHash: string;
}

export interface NewUser {
  email: string;
  fullName: string;
  role: Role;
  passwordHash: string;
}

export interface UserFilter {
  role?: Role;
  isActive?: boolean;
  q?: string;
}

export type UserSortField = 'fullName' | 'email' | 'role' | 'createdAt';
