/**
 * Implements: TC-25, TC-10, INT-01, LON-F01, BRL-01
 * Mock staff directory: looks up the seeded user and compares the bcrypt hash. No network call.
 * A dummy hash is compared when the user is unknown so response time does not reveal which ids exist.
 */
import bcrypt from 'bcryptjs';
import type { UsersRepository } from '../../modules/users/users.repository';
import type { DirectoryPort, DirectoryUser } from '../ports';

const DUMMY_HASH = bcrypt.hashSync('timing_safe_dummy_placeholder', 10);

export class MockDirectoryAdapter implements DirectoryPort {
  constructor(private readonly users: UsersRepository) {}

  authenticate(userId: string, password: string): DirectoryUser | null {
    const user = this.users.findCredentialsByUserId(userId.trim().toLowerCase());
    const passwordOk = bcrypt.compareSync(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.isActive || !passwordOk) return null;
    return {
      id: user.id,
      userId: user.userId,
      fullName: user.fullName,
      role: user.role,
      approverTier: user.approverTier,
      isActive: user.isActive,
    };
  }
}
