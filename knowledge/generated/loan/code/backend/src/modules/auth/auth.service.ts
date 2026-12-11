/**
 * Implements: TC-10, LON-F01, BRL-01, BRL-02, BRL-03, API-02, API-03, SEC-01, SEC-02
 * POC mock sign-in through the staff-directory adapter (INT-01): HS256 JWT, lifetime = SESSION_HOURS.
 * NOT a production identity solution (OQ-035). The user is re-read from `users` on every call so a
 * role change or deactivation applies from the next call (BRL-66).
 */
import jwt from 'jsonwebtoken';
import { Errors } from '../../common/errors';
import type { Logger } from '../../common/logger';
import { ROLES, type AuthUser, type Role } from '../../common/types';
import type { DirectoryPort } from '../../adapters/ports';
import type { ParametersService } from '../parameters/parameters.service';
import type { UsersRepository } from '../users/users.repository';
import type { LoginBody } from './auth.schema';
import type { LoginResult, LoginUser, TokenClaims } from './auth.types';

export class AuthService {
  constructor(
    private readonly directory: DirectoryPort,
    private readonly users: UsersRepository,
    private readonly parameters: ParametersService,
    private readonly jwtSecret: string,
    private readonly logger: Logger,
  ) {}

  login(input: LoginBody): LoginResult {
    const user = this.directory.authenticate(input.userId, input.password);
    if (!user) {
      // Same message for unknown id, wrong password and inactive user (BRL-01).
      this.logger.warn({ event: 'login_failed' }, 'login failed');
      throw Errors.unauthenticated('Invalid user ID or password');
    }
    const hours = this.parameters.int('SESSION_HOURS');
    const claims: TokenClaims = { sub: String(user.id) };
    const token = jwt.sign(claims, this.jwtSecret, { algorithm: 'HS256', expiresIn: `${hours}h` });
    this.logger.info({ event: 'login_succeeded', userId: user.id, role: user.role }, 'login succeeded');
    return {
      token,
      tokenType: 'Bearer',
      expiresIn: `${hours}h`,
      user: { id: user.id, userId: user.userId, name: user.fullName, role: user.role as Role, approverTier: user.approverTier },
    };
  }

  /** Used by the `authenticate` middleware. Throws on any invalid token or inactive user. */
  verifyToken = (token: string): AuthUser => {
    const payload = jwt.verify(token, this.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'string') throw new Error('Unexpected token payload');
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) throw new Error('Invalid token claims');
    const user = this.users.findById(id);
    if (!user || !user.isActive || !ROLES.includes(user.role)) throw new Error('User not active');
    return { id: user.id, userId: user.userId, role: user.role, name: user.fullName, tier: user.approverTier };
  };

  me(actor: AuthUser): LoginUser {
    return { id: actor.id, userId: actor.userId, name: actor.name, role: actor.role, approverTier: actor.tier };
  }
}
