FROM node:24-slim AS base
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm ci

FROM deps AS development
COPY . .
RUN chmod +x docker-entrypoint.sh
ENTRYPOINT ["/bin/sh", "docker-entrypoint.sh"]
CMD ["npm", "run", "start:dev"]

FROM deps AS builder
COPY . .
# No environment-specific values here: one image serves every environment. APP_WEB_URL and the rest
# come from the runtime environment (Compose env_file / .env.<NODE_ENV>).
RUN npm run build

FROM node:24-slim AS production
RUN useradd -ms /bin/sh -u 1001 app
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=app:app /app/migrations ./migrations
COPY --from=builder --chown=app:app /app/src/prisma/* ./src/prisma/
# prisma.config.ts (migrations) imports the env loader.
COPY --from=builder --chown=app:app /app/src/load-env.ts ./src/load-env.ts
COPY --chown=app:app docker-entrypoint.sh ./docker-entrypoint.sh
COPY --from=builder --chown=app:app /app/scripts ./scripts
RUN chmod +x docker-entrypoint.sh
USER app
EXPOSE 3005
ENV PORT=3005
ENTRYPOINT ["/bin/sh", "docker-entrypoint.sh"]
CMD ["npm", "run", "start:prod"]
