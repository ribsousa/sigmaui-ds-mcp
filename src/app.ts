import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { HTTPException } from 'hono/http-exception';
import { createMiddleware } from 'hono/factory';
import { rateLimiter } from 'hono-rate-limiter';
import { StreamableHTTPTransport } from '@hono/mcp';
import { buildMcpServer } from '@/mcp';
import { ALLOWED_ORIGINS, MCP_ALLOWED_HEADERS, MCP_EXPOSE_HEADERS, MCP_METHODS } from '@/config';
import { registerAuth } from '@/auth';
import { errorHandler } from '@/error';
import { version } from '../package.json';

const mcpServer = buildMcpServer();

// Proteção contra DNS rebinding (spec MCP §Streamable HTTP Security)
const validateOrigin = createMiddleware(async (c, next) => {
  const origin = c.req.header('origin');
  if (origin && !ALLOWED_ORIGINS.some((allowed) => origin.startsWith(allowed))) {
    throw new HTTPException(403, { message: 'Origin not permitted.' });
  }
  return next();
});

export function createApp() {
  const app = new Hono();

  app.use(logger());

  app.use(
    cors({
      origin: ALLOWED_ORIGINS,
      allowMethods: MCP_METHODS,
      allowHeaders: [...MCP_ALLOWED_HEADERS, 'Authorization'],
      exposeHeaders: MCP_EXPOSE_HEADERS,
    }),
  );

  app.onError(errorHandler);

  app.use(rateLimiter({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: 'draft-7',
    skipFailedRequests: true,
    keyGenerator: (c) => c.req.header('x-forwarded-for') ?? c.req.header('x-real-ip') ?? 'anonymous',
    skip: (c) => c.req.path === '/health',
  }));

  registerAuth(app);

  const transport = new StreamableHTTPTransport();

  app.all('/mcp', validateOrigin, async (c) => {
    if (!mcpServer.isConnected()) {
      await mcpServer.connect(transport);
    }
    return transport.handleRequest(c);
  });

  app.get('/health', (c) =>
    c.json({ status: 'ok', server: 'sigmaui-ds-mcp', version }),
  );

  return app;
}
