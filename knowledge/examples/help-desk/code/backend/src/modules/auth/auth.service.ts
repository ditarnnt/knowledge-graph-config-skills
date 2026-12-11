/**
 * POC mock authentication: e-mail + password against seeded users, HS256 JWT.
 * NOT a production identity solution (no refresh tokens, lockout, MFA or SSO) - in a real
 * deployment this module is replaced by the organisation's identity provider while the
 * `authenticate` / `requireRole` contract stays the same.
 */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Errors } from '../../common/errors';
import type { Logger } from '../../common/logger';
import { ROLES, type AuthUser, type Role } from '../../common/types';
import type { UsersRepository } from '../users/users.repository';
import type { User } from '../users/users.types';
import type { LoginBody } from './auth.schema';
import type { LoginResult, TokenClaims } from './auth.types';

// Compared against when the e-mail is unknown so response time does not reveal which e-mails exist.
const DUMMY_HASH = bcrypt.hashSync('timing_safe_dummy_placeholder', 10);

export interface AuthServiceOptions {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly options: AuthServiceOptions,
    private readonly logger: Logger,
  ) {}

  async login(input: LoginBody): Promise<LoginResult> {
    const user = this.users.findCredentialsByEmail(input.email);
    const passwordOk = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.isActive || !passwordOk) {
      // Same message for every failure - do not reveal whether the account exists.
      this.logger.warn({ event: 'login_failed', userId: user?.id }, 'login failed');
      throw Errors.unauthenticated('Invalid email or password');
    }
    const claims: TokenClaims = { sub: String(user.id), role: user.role, name: user.fullName };
    const token = jwt.sign(claims, this.options.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: this.options.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
    this.logger.info({ event: 'login_succeeded', userId: user.id, role: user.role }, 'login succeeded');
    return {
      token,
      tokenType: 'Bearer',
      expiresIn: this.options.jwtExpiresIn,
      user: { id: user.id, name: user.fullName, role: user.role },
    };
  }

  /** Used by the `authenticate` middleware. Throws on any invalid token. */
  verifyToken = (token: string): AuthUser => {
    const payload = jwt.verify(token, this.options.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'string') throw new Error('Unexpected token payload');
    const id = Number(payload.sub);
    const role = payload.role as Role;
    if (!Number.isInteger(id) || id <= 0 || !ROLES.includes(role) || typeof payload.name !== 'string') {
      throw new Error('Invalid token claims');
    }
    return { id, role, name: payload.name };
  };

  async me(actor: AuthUser): Promise<User> {
    const user = this.users.findById(actor.id);
    if (!user || !user.isActive) throw Errors.unauthenticated('User no longer active');
    return user;
  }
}
