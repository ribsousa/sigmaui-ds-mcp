FROM oven/bun:1-alpine AS base
WORKDIR /app

# Camada de dependências separada — rebuilda só quando package.json ou bun.lock mudam
FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

# Imagem final
FROM base
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY src ./src

ENV PORT=3333
EXPOSE 3333

CMD ["bun", "src/index.ts"]
