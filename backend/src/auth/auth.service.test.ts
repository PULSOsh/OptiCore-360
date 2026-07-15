import assert from 'node:assert/strict';
import test from 'node:test';

import { AuthService } from './auth.service';
import type { AuthRepository, AuthSessionRecord, AuthUserRecord, CreateAuthSessionInput, CreateSystemUserInput } from './auth.types';

class TestAuthRepository implements AuthRepository {
  public readonly revokedUsers: string[] = [];

  public async createSession(_input: CreateAuthSessionInput): Promise<void> {
    throw new Error('Not used by this test.');
  }

  public async createAuditLog(_input: { action: string; entityId?: string; entityType: string; metadata?: string; userId?: string }): Promise<void> {}

  public async createUser(_input: CreateSystemUserInput): Promise<AuthUserRecord> {
    throw new Error('Not used by this test.');
  }

  public async deactivateUser(_userId: string): Promise<void> {}

  public async findSessionByTokenHash(_tokenHash: string): Promise<AuthSessionRecord | null> {
    return null;
  }

  public async findUserByEmailNormalized(emailNormalized: string): Promise<AuthUserRecord | null> {
    return emailNormalized === 'member@example.com'
      ? { active: true, emailNormalized, id: 'member-1', mustChangePassword: false, name: 'Member', passwordHash: null, role: 'CONSULTANT', permissions: [], isSystemAdmin: false }
      : null;
  }

  public async revokeSessionsForUser(userId: string, _revokedAt: Date): Promise<void> {
    this.revokedUsers.push(userId);
  }

  public async updatePassword(_userId: string, _passwordHash: string, _mustChangePassword: boolean): Promise<void> {}
}

test('auth normalizes email and rejects duplicates', async () => {
  const auth = new AuthService(new TestAuthRepository());

  const normalized = auth.normalizeEmail('  Member@Example.COM ');

  assert.equal(normalized, 'member@example.com');
  await assert.rejects(auth.assertEmailAvailable(normalized));
});

test('auth does not authenticate a revoked session', async () => {
  const auth = new AuthService(new TestAuthRepository());

  const authenticated = auth.isSessionAuthentic({
    active: true,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: new Date(),
  });

  assert.equal(authenticated, false);
});

test('auth deactivating a member revokes every active session', async () => {
  const repository = new TestAuthRepository();
  const auth = new AuthService(repository);

  await auth.deactivateMember('member-1', new Date('2026-07-13T00:00:00.000Z'));

  assert.deepEqual(repository.revokedUsers, ['member-1']);
});
