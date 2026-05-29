export const PORT = Number(Bun.env.PORT ?? 3333);

export const ALLOWED_ORIGINS = (Bun.env.ALLOWED_ORIGINS ?? 'http://localhost').split(',');

export const MCP_ALLOWED_HEADERS = ['Content-Type', 'MCP-Session-Id', 'MCP-Protocol-Version', 'Last-Event-ID', 'Authorization'];
export const MCP_EXPOSE_HEADERS = ['MCP-Session-Id'];
export const MCP_METHODS = ['GET', 'POST', 'DELETE', 'OPTIONS'];

export interface AuthProviderConfig {
  jwksUri: string;
  issuer: string;
  audience: string;
  algorithms: ['RS256'];
  serverUrl: string;
}

export const AUTH_PROVIDER: AuthProviderConfig | null = (() => {
  const tenantId = Bun.env.AZURE_TENANT_ID;
  const clientId = Bun.env.AZURE_CLIENT_ID;
  if (!tenantId || !clientId) return null;

  const authority = Bun.env.AZURE_AUTHORITY ?? 'https://login.microsoftonline.com';
  const baseUrl = `${authority}/${tenantId}`;

  return {
    jwksUri: `${baseUrl}/discovery/v2.0/keys`,
    issuer: `${baseUrl}/v2.0`,
    audience: clientId,
    algorithms: ['RS256'],
    serverUrl: Bun.env.SERVER_URL ?? `http://localhost:${PORT}`,
  };
})();

