import { describe, test, expect } from 'bun:test';
// ALLOWED_ORIGINS é resolvido em tempo de import via Bun.env, então o módulo é carregado uma
// única vez no processo de teste. Todos os testes usam a config padrão (http://localhost).
import { createApp } from './app';

const app = createApp();

describe('/health', () => {
  test('retorna 200 com status ok', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.server).toBe('sigmaui-ds-mcp');
    expect(typeof body.version).toBe('string');
  });
});

// ─── validateOrigin ───────────────────────────────────────────────────────────
// ALLOWED_ORIGINS padrão: ['http://localhost']

describe('validateOrigin middleware', () => {
  test('requisição sem header Origin é permitida', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
  });

  test('Origin exata http://localhost — é permitida', async () => {
    const res = await app.request('/health', {
      headers: { Origin: 'http://localhost' },
    });
    expect(res.status).toBe(200);
  });

  test('Origin com porta (http://localhost:3000) — é permitida via startsWith', async () => {
    // A validação usa origin.startsWith(allowed), então subdomínios/portas de localhost passam
    const res = await app.request('/mcp', {
      method: 'GET',
      headers: { Origin: 'http://localhost:3000' },
    });
    expect(res.status).not.toBe(403);
  });

  test('Origin http://evil.com — rejeitada com 403', async () => {
    const res = await app.request('/mcp', {
      method: 'GET',
      headers: { Origin: 'http://evil.com' },
    });
    expect(res.status).toBe(403);
  });

  test('Origin https://localhost — rejeitada (protocolo diferente)', async () => {
    const res = await app.request('/mcp', {
      method: 'GET',
      headers: { Origin: 'https://localhost' },
    });
    expect(res.status).toBe(403);
  });
});

// ─── lógica de validação de origem (unit test puro) ──────────────────────────
// Testa a regra de negócio sem depender do Hono/HTTP.

function isOriginAllowed(origin: string | undefined, allowed: string[]): boolean {
  if (!origin) return true;
  return allowed.some((a) => origin.startsWith(a));
}

describe('isOriginAllowed — lógica pura', () => {
  const origins = ['http://localhost', 'https://app.example.com'];

  test('origem undefined é permitida', () => {
    expect(isOriginAllowed(undefined, origins)).toBe(true);
  });

  test('origem exata na lista é permitida', () => {
    expect(isOriginAllowed('https://app.example.com', origins)).toBe(true);
    expect(isOriginAllowed('http://localhost', origins)).toBe(true);
  });

  test('subdomínio de origem permitida é aceito via startsWith', () => {
    expect(isOriginAllowed('http://localhost:5173', origins)).toBe(true);
    expect(isOriginAllowed('https://app.example.com/path', origins)).toBe(true);
  });

  test('origem fora da lista é rejeitada', () => {
    expect(isOriginAllowed('http://evil.com', origins)).toBe(false);
    expect(isOriginAllowed('https://attacker.com', origins)).toBe(false);
  });

  test('lista vazia rejeita qualquer origem', () => {
    expect(isOriginAllowed('http://localhost', [])).toBe(false);
  });
});
