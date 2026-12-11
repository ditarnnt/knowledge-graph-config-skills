/**
 * Implements: TC-10, API-02
 */
import type { Role } from '../../common/types';

export interface TokenClaims {
  sub: string;
}

export interface LoginUser {
  id: number;
  userId: string;
  name: string;
  role: Role;
  approverTier: number | null;
}

export interface LoginResult {
  token: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: LoginUser;
}
