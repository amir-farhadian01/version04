FROM node:22.14.0-alpine AS base
WORKDIR /app

# Install OpenSSL (required by Prisma on Alpine)
RUN apk add --no-cache openssl

# Install dependencies
COPY package*.json ./
RUN npm ci

# The client and admin dashboard have an independent lockfile. Install their
# exact dependency graph before copying source so image builds do not depend on
# a developer's local frontend/node_modules directory.
COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci --legacy-peer-deps

# Generate Prisma Client
COPY prisma ./prisma/
RUN npx prisma generate

# Copy all source
COPY . .

# ─── Development stage ────────────────────────────────────────────────────────
FROM base AS development
ENV NODE_ENV=development
EXPOSE 8080
CMD ["npm", "run", "dev"]

# ─── Build stage ─────────────────────────────────────────────────────────────
FROM base AS builder
ENV NODE_ENV=production
RUN npm run build
RUN npm run build:admin

# ─── Web server of the test site (deploy/compose.yml): the built pages ─────────
FROM caddy:2.10-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=builder /app/frontend/dist /srv/site
COPY --from=builder /app/frontend/admin/dist /srv/admin

# ─── Production stage ────────────────────────────────────────────────────────
FROM node:22.14.0-alpine AS production
WORKDIR /app
ARG GIT_SHA
ENV GIT_SHA=${GIT_SHA}
ENV NODE_ENV=production

RUN apk add --no-cache openssl

# The API is TypeScript at runtime. Copy the verified builder workspace so the
# generated Prisma client and the `tsx` loader are the exact build-time ones.
COPY --from=builder /app /app

EXPOSE 8080
CMD ["node", "--import", "tsx", "server.ts"]
