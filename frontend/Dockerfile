# ── Stage 1: Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app
COPY package.json .
RUN npm install
COPY . .

# VITE_API_URL is injected at build time for Cloud Run
# Leave blank for local (Vite proxy handles it)
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# ── Stage 2: Serve ──────────────────────────────────────────────────────────
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html

# nginx config that handles React SPA routing
RUN echo 'server { \
  listen 80; \
  root /usr/share/nginx/html; \
  index index.html; \
  location / { try_files $uri $uri/ /index.html; } \
  location /api { proxy_pass http://backend:8000; } \
  location /uploads { proxy_pass http://backend:8000; } \
}' > /etc/nginx/conf.d/default.conf

# Cloud Run uses PORT env var
ENV PORT=80
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
