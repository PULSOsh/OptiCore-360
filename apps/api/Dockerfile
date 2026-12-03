FROM node:20-bookworm-slim AS base
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/database/package.json packages/database/package.json
RUN pnpm install --filter @opticore/api... --frozen-lockfile=false

FROM deps AS build
COPY packages/database packages/database
COPY apps/api apps/api
RUN pnpm --filter @opticore/database generate
RUN pnpm --filter @opticore/database build
RUN pnpm --filter @opticore/api build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/packages/database ./packages/database
COPY apps/api/package.json ./apps/api/package.json

COPY --from=build /app/packages/database/node_modules ./packages/database/node_modules

WORKDIR /app/apps/api
EXPOSE 4000
CMD ["sh", "-c", "node ../../packages/database/node_modules/prisma/build/index.js db execute --file=../../packages/database/prisma/migrations/20260816000000_add_sale_date/migration.sql --schema=../../packages/database/prisma/schema.prisma && node ../../packages/database/node_modules/prisma/build/index.js db push --skip-generate --schema=../../packages/database/prisma/schema.prisma && node ../../packages/database/node_modules/tsx/dist/cli.mjs ../../packages/database/prisma/backfill-permissions.ts && node dist/server.js"]
