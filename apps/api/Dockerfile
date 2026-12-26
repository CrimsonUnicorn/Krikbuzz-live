# syntax=docker/dockerfile:1
FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
# tsx is needed at runtime for the API and migration command.
RUN npm ci --workspace @krikbuzz/api --workspace @krikbuzz/shared --include=dev --no-audit --no-fund

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
COPY --from=dependencies /app/ /app/
COPY tsconfig.base.json ./
COPY --chmod=u=rwX,go=rX apps/api/src apps/api/src
COPY --chmod=u=rwX,go=rX apps/api/migrations apps/api/migrations
COPY apps/api/tsconfig.json apps/api/tsconfig.json
COPY --chmod=u=rwX,go=rX packages/shared/src packages/shared/src
COPY packages/shared/tsconfig.json packages/shared/tsconfig.json
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s \
  CMD node -e 'fetch("http://127.0.0.1:" + process.env.PORT + "/api/health").then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))'
CMD ["node", "--import", "tsx", "apps/api/src/server.ts"]
