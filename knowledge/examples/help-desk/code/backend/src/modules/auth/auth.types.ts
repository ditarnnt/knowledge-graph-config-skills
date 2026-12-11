import type { Role } from '../../common/types';

/** Claims carried in the JWT. `sub` is the user id as a string (JWT convention). */
export interface TokenClaims {
  sub: string;
  role: Role;
  name: string;
}

export interface LoginResult {
  token: string;
  tokenType: 'Bearer';
  expiresIn: string;
  user: { id: number; name: string; role: Role };
}
