/**
 * Implements: TC-10, LON-F31, ENT-01
 */
import type { Role } from '../../common/types';

export interface User {
  id: number;
  userId: string;
  fullName: string;
  email: string;
  role: Role;
  approverTier: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserCredentials extends User {
  passwordHash: string;
}

export interface NewUser {
  userId: string;
  fullName: string;
  email: string;
  role: Role;
  approverTier: number | null;
  passwordHash: string;
}
