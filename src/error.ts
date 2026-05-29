import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { AUTH_PROVIDER } from '@/config';

export function errorHandler(err: Error, c: Context): Response {
  if (err instanceof HTTPException) {
    if (err.status === 401 && AUTH_PROVIDER) {
      return c.text('Unauthorized', 401, {
        'WWW-Authenticate': `Bearer resource_metadata="${AUTH_PROVIDER.serverUrl}/.well-known/oauth-protected-resource"`,
      });
    }
    return err.getResponse();
  }

  console.error('[sigmaui-mcp]', err);
  return c.json({ error: 'Internal Server Error' }, 500);
}
