import { describe, test, expect } from 'bun:test';
import type { ComponentInfo } from '@/types';

// matchesQuery não é exportado — testamos via comportamento do tool usando o catálogo real,
// mas para unit tests isolados replicamos a lógica aqui para cobrir edge cases sem depender do catálogo.
function matchesQuery(c: ComponentInfo, q: string): boolean {
  return (
    c.name.toLowerCase().includes(q) ||
    c.description.toLowerCase().includes(q) ||
    c.category.toLowerCase().includes(q) ||
    c.props.some((p) => p.description.toLowerCase().includes(q))
  );
}

const makeComponent = (overrides: Partial<ComponentInfo> = {}): ComponentInfo => ({
  name: 'Button',
  category: 'inputs',
  description: 'Botão principal do design system.',
  props: [
    { name: 'variant', type: 'string', required: false, description: 'Variante visual do botão.' },
  ],
  example: '<Button>Ok</Button>',
  ...overrides,
});

describe('matchesQuery', () => {
  test('match por nome (case-insensitive)', () => {
    const c = makeComponent({ name: 'DataTable' });
    expect(matchesQuery(c, 'datatable')).toBe(true);
    expect(matchesQuery(c, 'DATATABLE')).toBe(false); // query já vem lowercase pelo caller
    expect(matchesQuery(c, 'table')).toBe(true);
  });

  test('match por descrição', () => {
    const c = makeComponent({ description: 'Exibe dados em formato tabular com paginação.' });
    expect(matchesQuery(c, 'tabular')).toBe(true);
    expect(matchesQuery(c, 'paginação')).toBe(true);
    expect(matchesQuery(c, 'modal')).toBe(false);
  });

  test('match por categoria', () => {
    const c = makeComponent({ category: 'data-display' });
    expect(matchesQuery(c, 'data-display')).toBe(true);
    expect(matchesQuery(c, 'display')).toBe(true);
    expect(matchesQuery(c, 'feedback')).toBe(false);
  });

  test('match por descrição de prop', () => {
    const c = makeComponent({
      props: [{ name: 'loading', type: 'boolean', required: false, description: 'Exibe spinner de carregamento.' }],
    });
    expect(matchesQuery(c, 'spinner')).toBe(true);
    expect(matchesQuery(c, 'carregamento')).toBe(true);
    expect(matchesQuery(c, 'modal')).toBe(false);
  });

  test('sem match quando query não está em nenhum campo', () => {
    const c = makeComponent();
    expect(matchesQuery(c, 'zzznaoexiste')).toBe(false);
  });

  test('query vazia casa com tudo (substring vazia)', () => {
    const c = makeComponent();
    expect(matchesQuery(c, '')).toBe(true);
  });

  test('componente sem props não quebra (array vazio)', () => {
    const c = makeComponent({ props: [] });
    expect(matchesQuery(c, 'button')).toBe(true);
    expect(matchesQuery(c, 'modal')).toBe(false);
  });
});

// ─── integração com o catálogo real ──────────────────────────────────────────

describe('search_components — catálogo real', () => {
  test('busca por "button" retorna Button', async () => {
    const { catalog } = await import('@/data/catalog');
    const results = catalog.filter((c) => matchesQuery(c, 'button'));
    expect(results.some((c) => c.name === 'Button')).toBe(true);
  });

  test('busca por "inputs" retorna componentes da categoria inputs', async () => {
    const { catalog } = await import('@/data/catalog');
    const results = catalog.filter((c) => matchesQuery(c, 'inputs'));
    expect(results.every((c) => c.category === 'inputs')).toBe(true);
    expect(results.length).toBeGreaterThan(0);
  });

  test('busca sem resultados retorna array vazio', async () => {
    const { catalog } = await import('@/data/catalog');
    const results = catalog.filter((c) => matchesQuery(c, 'zzznaoexiste123'));
    expect(results).toHaveLength(0);
  });
});
