import type { Context, Hono } from 'hono';
import { jwk } from 'hono/jwk';
import { AUTH_PROVIDER } from '@/config';

export function registerAuth(app: Hono): void {
  const provider = AUTH_PROVIDER;
  if (!provider) return;

  const middleware = jwk({
    jwks_uri: provider.jwksUri,
    alg: provider.algorithms,
    verification: { iss: provider.issuer, aud: provider.audience },
  });

  app.use('/mcp/*', middleware);
  app.use('/mcp', middleware);

  app.get('/.well-known/oauth-protected-resource', (c: Context) =>
    c.json({
      resource: `${provider.serverUrl}/mcp`,
      authorization_servers: [provider.issuer],
      scopes_supported: [],
      bearer_methods_supported: ['header'],
    }),
  );
}
