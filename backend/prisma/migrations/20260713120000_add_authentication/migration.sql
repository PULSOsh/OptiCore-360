-- This migration is additive for existing SystemUser records: authentication
-- fields are nullable, so legacy users remain valid data but cannot sign in
-- until an email and password hash are assigned.
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_AccessProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "discountLimitBasisPoints" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_AccessProfile" ("active", "createdAt", "discountLimitBasisPoints", "id", "name")
SELECT "active", "createdAt", "discountLimitBasisPoints", "id", "name" FROM "AccessProfile";
DROP TABLE "AccessProfile";
ALTER TABLE "new_AccessProfile" RENAME TO "AccessProfile";
CREATE UNIQUE INDEX "AccessProfile_name_key" ON "AccessProfile"("name");

CREATE TABLE "new_SystemUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'CONSULTANT',
    "profileId" TEXT,
    "emailNormalized" TEXT,
    "passwordHash" TEXT,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "commissionRateBasisPoints" INTEGER NOT NULL DEFAULT 0,
    "discountLimitBasisPoints" INTEGER,
    "discountLimitSource" TEXT,
    "isSystemAdmin" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SystemUser_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "AccessProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SystemUser" ("active", "commissionRateBasisPoints", "createdAt", "id", "isSystemAdmin", "name", "profileId", "role", "updatedAt")
SELECT "active", "commissionRateBasisPoints", "createdAt", "id", "isSystemAdmin", "name", "profileId", "role", "updatedAt" FROM "SystemUser";
DROP TABLE "SystemUser";
ALTER TABLE "new_SystemUser" RENAME TO "SystemUser";
CREATE UNIQUE INDEX "SystemUser_emailNormalized_key" ON "SystemUser"("emailNormalized");
CREATE INDEX "SystemUser_active_name_idx" ON "SystemUser"("active", "name");

CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "SystemUser" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");
CREATE INDEX "AuthSession_userId_expiresAt_idx" ON "AuthSession"("userId", "expiresAt");
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "SystemUser" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

PRAGMA foreign_keys=ON;
