import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { HTTPException } from 'hono/http-exception';
import { createMiddleware } from 'hono/factory';
import { StreamableHTTPTransport } from '@hono/mcp';
import { buildMcpServer } from '@/mcp';
import { ALLOWED_ORIGINS, MCP_ALLOWED_HEADERS, MCP_EXPOSE_HEADERS, MCP_METHODS } from '@/config';
import { version } from '../package.json';

const mcpServer = buildMcpServer();

// Proteção contra DNS rebinding (spec MCP §Streamable HTTP Security)
const validateOrigin = createMiddleware(async (c, next) => {
  const origin = c.req.header('origin');
  if (origin && !ALLOWED_ORIGINS.some((allowed) => origin.startsWith(allowed))) {
    throw new HTTPException(403, { message: 'Origin não permitida.' });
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
      allowHeaders: MCP_ALLOWED_HEADERS,
      exposeHeaders: MCP_EXPOSE_HEADERS,
    }),
  );

  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      return err.getResponse();
    }
    console.error('[sigmaui-mcp] Unhandled error:', err);
    return c.json({ error: 'Internal Server Error' }, 500);
  });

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
