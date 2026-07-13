import 'dotenv/config';

import { AuthService } from '../src/auth/auth.service';
import { prisma } from '../src/prisma';

const INITIAL_ADMIN_ENVIRONMENT_VARIABLES = {
  EMAIL: 'INITIAL_ADMIN_EMAIL',
  NAME: 'INITIAL_ADMIN_NAME',
  PASSWORD: 'INITIAL_ADMIN_PASSWORD',
} as const;

type InitialAdminEnvironmentVariable = (typeof INITIAL_ADMIN_ENVIRONMENT_VARIABLES)[keyof typeof INITIAL_ADMIN_ENVIRONMENT_VARIABLES];

interface InitialAdminConfiguration {
  email: string;
  name: string;
  password: string;
}

function getRequiredEnvironmentVariable(name: InitialAdminEnvironmentVariable): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getInitialAdminConfiguration(): InitialAdminConfiguration {
  return {
    email: getRequiredEnvironmentVariable(INITIAL_ADMIN_ENVIRONMENT_VARIABLES.EMAIL),
    name: getRequiredEnvironmentVariable(INITIAL_ADMIN_ENVIRONMENT_VARIABLES.NAME),
    password: getRequiredEnvironmentVariable(INITIAL_ADMIN_ENVIRONMENT_VARIABLES.PASSWORD),
  };
}

async function provisionInitialAdmin(): Promise<void> {
  const configuration = getInitialAdminConfiguration();
  const auth = new AuthService();
  const emailNormalized = auth.normalizeEmail(configuration.email);
  const existingUser = await prisma.systemUser.findUnique({ where: { emailNormalized } });

  if (existingUser === null) {
    await prisma.systemUser.create({
      data: {
        active: true,
        emailNormalized,
        isSystemAdmin: true,
        mustChangePassword: true,
        name: configuration.name,
        passwordHash: await auth.hashPassword(configuration.password),
        role: 'ADMIN',
      },
    });
    return;
  }

  await prisma.systemUser.update({
    where: { id: existingUser.id },
    data: {
      active: true,
      isSystemAdmin: true,
      ...(existingUser.passwordHash === null
        ? {
            mustChangePassword: true,
            passwordHash: await auth.hashPassword(configuration.password),
          }
        : {}),
      role: 'ADMIN',
    },
  });
}

provisionInitialAdmin()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Initial admin provisioning failed.';
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
