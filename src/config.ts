export const PORT = Number(Bun.env.PORT ?? 3333);

export const ALLOWED_ORIGINS = (Bun.env.ALLOWED_ORIGINS ?? 'http://localhost').split(',');

export const MCP_ALLOWED_HEADERS = ['Content-Type', 'MCP-Session-Id', 'MCP-Protocol-Version', 'Last-Event-ID'];
export const MCP_EXPOSE_HEADERS = ['MCP-Session-Id'];
export const MCP_METHODS = ['GET', 'POST', 'DELETE', 'OPTIONS'];
