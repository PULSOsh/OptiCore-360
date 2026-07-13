import { createHash, randomBytes } from 'node:crypto';

import argon2 from 'argon2';

import { prisma } from '../prisma';
import type {
  AuthRepository,
  AuthSessionRecord,
  AuthenticatedSession,
  AuthUserRecord,
  CreateAuthSessionInput,
  CreateSystemUserInput,
} from './auth.types';

const TOKEN_ENCODING = 'hex';
const TOKEN_BYTES = 32;
const TOKEN_HASH_ALGORITHM = 'sha256';

export class DuplicateEmailError extends Error {
  public constructor() {
    super('An account already exists for this email address.');
    this.name = 'DuplicateEmailError';
  }
}

class PrismaAuthRepository implements AuthRepository {
  public async createAuditLog(input: { action: string; entityId?: string; entityType: string; metadata?: string; userId?: string }): Promise<void> {
    await prisma.auditLog.create({ data: input });
  }
  public async createSession(input: CreateAuthSessionInput): Promise<void> {
    await prisma.authSession.create({ data: input });
  }

  public async createUser(input: CreateSystemUserInput): Promise<AuthUserRecord> {
    return prisma.systemUser.create({ data: input });
  }

  public async deactivateUser(userId: string): Promise<void> {
    await prisma.systemUser.update({
      where: { id: userId },
      data: { active: false },
    });
  }

  public async findSessionByTokenHash(tokenHash: string): Promise<AuthSessionRecord | null> {
    const session = await prisma.authSession.findUnique({
      where: { tokenHash },
      include: { user: { select: { active: true } } },
    });

    if (session === null) {
      return null;
    }

    return {
      active: session.user.active,
      expiresAt: session.expiresAt,
      id: session.id,
      revokedAt: session.revokedAt,
      tokenHash: session.tokenHash,
      userId: session.userId,
    };
  }

  public async findUserByEmailNormalized(emailNormalized: string): Promise<AuthUserRecord | null> {
    return prisma.systemUser.findUnique({ where: { emailNormalized } });
  }

  public async revokeSessionsForUser(userId: string, revokedAt: Date): Promise<void> {
    await prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
  }

  public async updatePassword(userId: string, passwordHash: string, mustChangePassword: boolean): Promise<void> {
    await prisma.systemUser.update({ where: { id: userId }, data: { passwordHash, mustChangePassword } });
  }
}

export class AuthService {
  private readonly repository: AuthRepository;

  public constructor(repository: AuthRepository = new PrismaAuthRepository()) {
    this.repository = repository;
  }

  public async assertEmailAvailable(emailNormalized: string): Promise<void> {
    const existingUser = await this.repository.findUserByEmailNormalized(emailNormalized);

    if (existingUser !== null) {
      throw new DuplicateEmailError();
    }
  }

  public async createSession(userId: string, expiresAt: Date): Promise<string> {
    const token = randomBytes(TOKEN_BYTES).toString(TOKEN_ENCODING);
    await this.repository.createSession({
      expiresAt,
      tokenHash: this.hashSessionToken(token),
      userId,
    });
    return token;
  }

  public async createUser(input: CreateSystemUserInput): Promise<AuthUserRecord> {
    await this.assertEmailAvailable(input.emailNormalized);
    return this.repository.createUser(input);
  }

  public async audit(action: string, entityType: string, input: { entityId?: string; metadata?: string; userId?: string } = {}): Promise<void> {
    await this.repository.createAuditLog({ action, entityType, ...input });
  }

  public async deactivateMember(userId: string, now: Date = new Date()): Promise<void> {
    await this.repository.deactivateUser(userId);
    await this.repository.revokeSessionsForUser(userId, now);
  }

  public async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    return this.repository.findUserByEmailNormalized(this.normalizeEmail(email));
  }

  public async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  public async isSessionTokenAuthentic(token: string, now: Date = new Date()): Promise<boolean> {
    const session = await this.repository.findSessionByTokenHash(this.hashSessionToken(token));
    return session !== null && this.isSessionAuthentic(session, now);
  }

  public isSessionAuthentic(session: AuthenticatedSession, now: Date = new Date()): boolean {
    return session.active && session.revokedAt === null && session.expiresAt.getTime() > now.getTime();
  }

  public normalizeEmail(email: string): string {
    return email.trim().toLocaleLowerCase('en-US');
  }

  public sessionIdsToRevoke(sessionIds: readonly string[]): string[] {
    return [...sessionIds];
  }

  public async verifyPassword(passwordHash: string, password: string): Promise<boolean> {
    return argon2.verify(passwordHash, password);
  }

  public async replacePassword(userId: string, password: string, now: Date = new Date()): Promise<void> {
    await this.repository.updatePassword(userId, await this.hashPassword(password), false);
    await this.repository.revokeSessionsForUser(userId, now);
    await this.audit('PASSWORD_CHANGED', 'SystemUser', { entityId: userId, userId });
  }

  private hashSessionToken(token: string): string {
    return createHash(TOKEN_HASH_ALGORITHM).update(token).digest(TOKEN_ENCODING);
  }
}
