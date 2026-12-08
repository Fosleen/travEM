# Build from the repository root: the backend imports shared modules from client/utils.
FROM node:24-bookworm-slim AS deps
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production API_PORT=8080
WORKDIR /app/backend
COPY --from=deps /app/backend/node_modules ./node_modules
COPY backend/package.json backend/server.js backend/database_management.js ./
COPY backend/app ./app
COPY backend/migrations ./migrations
COPY client/utils/*.mjs /app/client/utils/
RUN mkdir .runtime && chown node:node .runtime
USER node
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:'+process.env.API_PORT+'/livez').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
