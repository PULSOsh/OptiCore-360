export const AUTH_AUDIT_ACTION = {
  SESSION_CREATED: 'SESSION_CREATED',
  SESSION_REVOKED: 'SESSION_REVOKED',
  USER_DEACTIVATED: 'USER_DEACTIVATED',
} as const;

export type AuthAuditAction = (typeof AUTH_AUDIT_ACTION)[keyof typeof AUTH_AUDIT_ACTION];

export interface AuthenticatedSession {
  active: boolean;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AuthSessionRecord extends AuthenticatedSession {
  id: string;
  tokenHash: string;
  userId: string;
}

export interface AuthUserRecord {
  active: boolean;
  emailNormalized: string | null;
  id: string;
  mustChangePassword: boolean;
  name: string;
  passwordHash: string | null;
  role: string;
  permissions: string[];
  isSystemAdmin: boolean;
}

export interface CreateAuthSessionInput {
  expiresAt: Date;
  tokenHash: string;
  userId: string;
}

export interface CreateSystemUserInput {
  emailNormalized: string;
  mustChangePassword: boolean;
  name: string;
  passwordHash: string;
}

export interface AuthRepository {
  createAuditLog(input: { action: string; entityId?: string; entityType: string; metadata?: string; userId?: string }): Promise<void>;
  createSession(input: CreateAuthSessionInput): Promise<void>;
  createUser(input: CreateSystemUserInput): Promise<AuthUserRecord>;
  deactivateUser(userId: string): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<AuthSessionRecord | null>;
  findUserByEmailNormalized(emailNormalized: string): Promise<AuthUserRecord | null>;
  revokeSessionsForUser(userId: string, revokedAt: Date): Promise<void>;
  updatePassword(userId: string, passwordHash: string, mustChangePassword: boolean): Promise<void>;
}
