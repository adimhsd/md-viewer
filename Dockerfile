# Stage 1: Build static bundle
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY index.html 404.html vite.config.js ./
COPY public ./public
COPY src ./src

RUN npm run build

# Stage 2: Production runtime
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY server.mjs ./
COPY --from=builder /app/dist ./dist

USER node
EXPOSE 8080

CMD ["node", "server.mjs"]
