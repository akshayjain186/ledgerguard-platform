# ==========================================
# LedgerGuard Frontend Multi-Stage Dockerfile
# ==========================================

# 1. Build Stage
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json tsconfig*.json vite.config.ts tailwind.config.js postcss.config.js index.html ./
RUN npm ci

COPY src/ ./src/
COPY public/ ./public/
RUN npm run build

# 2. Production Web Server Stage
FROM nginx:alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
