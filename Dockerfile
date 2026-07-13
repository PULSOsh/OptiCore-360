FROM node:22-bookworm-slim AS frontend-builder

WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-bookworm-slim AS backend-builder

WORKDIR /app/backend
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
COPY backend/prisma/schema.postgres.prisma ./prisma/schema.prisma
RUN npx prisma generate && npm run build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_URL=file:/app/data/opticore.db
ENV DATABASE_FILE=/app/data/opticore.db

WORKDIR /app/backend

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=backend-builder /app/backend/dist ./dist
COPY --from=backend-builder /app/backend/node_modules/.prisma ./node_modules/.prisma
COPY --from=backend-builder /app/backend/node_modules/@prisma ./node_modules/@prisma
COPY backend/prisma/schema.postgres.prisma ./prisma/schema.prisma
COPY --from=frontend-builder /app/frontend/dist ./public
COPY docker-entrypoint.sh /usr/local/bin/opticore-entrypoint

RUN sed -i 's/\r$//' /usr/local/bin/opticore-entrypoint \
  && mkdir -p /app/data \
  && chown -R node:node /app /usr/local/bin/opticore-entrypoint \
  && chmod 755 /usr/local/bin/opticore-entrypoint

# USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/health').then((response) => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/opticore-entrypoint"]
CMD ["node", "dist/src/index.js"]
