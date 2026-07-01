FROM oven/bun:1.3

WORKDIR /app

# Install deps first for layer caching.
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile

# App source + build the React frontend into dist/.
COPY . .
RUN bun run build

# Persist DB + photos under /data (mount a volume here).
ENV DB_PATH=/data/rolodex.db
ENV UPLOADS_DIR=/data/uploads
ENV PORT=3000
EXPOSE 3000

CMD ["bun", "src/index.ts"]
