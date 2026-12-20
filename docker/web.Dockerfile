# Image web (Next.js) untuk development lokal. node_modules dipasang di image
# (Linux), lalu docker-compose.yml me-mount ./web untuk hot reload. node_modules
# milik laptop (macOS/Windows) tidak pernah dipakai di container.
FROM node:22-bookworm-slim

ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund

EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0", "--port", "3000"]
