FROM oven/bun:1-alpine AS base
WORKDIR /usr/src/app

# Install production dependencies in temp dir for better caching
FROM base AS install
RUN mkdir -p /temp/prod
COPY package.json bun.lock /temp/prod/
RUN cd /temp/prod && bun install --frozen-lockfile --production

# Final image
FROM base
COPY --from=install /temp/prod/node_modules node_modules
COPY package.json tsconfig.json ./
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3333
EXPOSE 3333

USER bun
CMD ["bun", "src/index.ts"]
