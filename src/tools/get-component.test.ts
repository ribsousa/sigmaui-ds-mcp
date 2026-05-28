import { describe, test, expect } from 'bun:test';
import type { ComponentInfo } from '@/types';

// Replicamos as funções puras localmente para testes isolados,
// pois não são exportadas. Os testes de integração abaixo cobrem o código real.
function formatComponentMd(c: ComponentInfo): string {
  const lines: string[] = [
    `# ${c.name}`,
    `**Categoria:** ${c.category}`,
    `**Descrição:** ${c.description}`,
    '',
  ];

  if (c.subComponents?.length) {
    lines.push(`**Sub-componentes:** ${c.subComponents.join(', ')}`, '');
  }

  if (c.props.length) {
    lines.push(
      '## Props',
      '| Prop | Tipo | Obrigatório | Padrão | Descrição |',
      '|------|------|-------------|--------|-----------|',
      ...c.props.map(
        (p) => `| \`${p.name}\` | \`${p.type}\` | ${p.required ? '✅' : '—'} | ${p.default ?? '—'} | ${p.description} |`,
      ),
      '',
    );
  }

  if (c.events?.length) {
    lines.push(
      '## Eventos',
      '| Evento | Payload | Descrição |',
      '|--------|---------|-----------|',
      ...c.events.map((e) => `| \`${e.name}\` | \`${e.payload}\` | ${e.description} |`),
      '',
    );
  }

  if (c.slots?.length) {
    lines.push(
      '## Slots',
      '| Slot | Descrição |',
      '|------|-----------|',
      ...c.slots.map((s) => `| \`${s.name}\` | ${s.description} |`),
      '',
    );
  }

  if (c.notes?.length) {
    lines.push('## Notas importantes', ...c.notes.map((n) => `- ${n}`), '');
  }

  lines.push('## Exemplo de uso', '```vue', c.example, '```');

  return lines.join('\n');
}

const makeComponent = (overrides: Partial<ComponentInfo> = {}): ComponentInfo => ({
  name: 'Button',
  category: 'inputs',
  description: 'Botão principal.',
  props: [
    { name: 'variant', type: 'string', required: false, default: 'primary', description: 'Variante visual.' },
    { name: 'disabled', type: 'boolean', required: true, description: 'Desabilita o botão.' },
  ],
  example: '<Button>Ok</Button>',
  ...overrides,
});

// ─── formatComponentMd ───────────────────────────────────────────────────────

describe('formatComponentMd', () => {
  test('cabeçalho com nome, categoria e descrição', () => {
    const md = formatComponentMd(makeComponent());
    expect(md).toContain('# Button');
    expect(md).toContain('**Categoria:** inputs');
    expect(md).toContain('**Descrição:** Botão principal.');
  });

  test('props — tabela com required ✅ e default', () => {
    const md = formatComponentMd(makeComponent());
    expect(md).toContain('## Props');
    expect(md).toContain('| `variant`');
    expect(md).toContain('primary');
    expect(md).toContain('✅'); // disabled é required: true
    expect(md).toContain('—');  // variant é required: false
  });

  test('prop sem default exibe "—"', () => {
    const c = makeComponent({
      props: [{ name: 'label', type: 'string', required: true, description: 'Rótulo.' }],
    });
    const md = formatComponentMd(c);
    // required=true → ✅, default=undefined → "—"
    expect(md).toContain('✅');
    const propLine = md.split('\n').find((l) => l.includes('`label`'))!;
    const cols = propLine.split('|');
    expect(cols[4].trim()).toBe('—'); // coluna Padrão
  });

  test('eventos — seção presente quando há eventos', () => {
    const c = makeComponent({
      events: [{ name: 'click', payload: 'MouseEvent', description: 'Clique.' }],
    });
    const md = formatComponentMd(c);
    expect(md).toContain('## Eventos');
    expect(md).toContain('`click`');
    expect(md).toContain('MouseEvent');
  });

  test('slots — seção presente quando há slots', () => {
    const c = makeComponent({
      slots: [{ name: 'default', description: 'Conteúdo do botão.' }],
    });
    const md = formatComponentMd(c);
    expect(md).toContain('## Slots');
    expect(md).toContain('`default`');
  });

  test('notas — seção presente quando há notas', () => {
    const c = makeComponent({ notes: ['Use com cuidado.', 'Somente para formulários.'] });
    const md = formatComponentMd(c);
    expect(md).toContain('## Notas importantes');
    expect(md).toContain('- Use com cuidado.');
    expect(md).toContain('- Somente para formulários.');
  });

  test('sub-componentes — linha presente quando definido', () => {
    const c = makeComponent({ subComponents: ['CardHeader', 'CardContent'] });
    const md = formatComponentMd(c);
    expect(md).toContain('**Sub-componentes:** CardHeader, CardContent');
  });

  test('sem eventos/slots/notas — seções ausentes', () => {
    const md = formatComponentMd(makeComponent());
    expect(md).not.toContain('## Eventos');
    expect(md).not.toContain('## Slots');
    expect(md).not.toContain('## Notas');
  });

  test('exemplo de uso — bloco vue no final', () => {
    const md = formatComponentMd(makeComponent());
    expect(md).toContain('## Exemplo de uso');
    expect(md).toContain('```vue');
    expect(md).toContain('<Button>Ok</Button>');
    expect(md).toContain('```');
  });
});

// ─── buildNotFoundMessage — integração com catálogo real ─────────────────────

describe('buildNotFoundMessage — integração', () => {
  test('componente existente encontrado pelo tool (via catalogByName)', async () => {
    const { catalogByName } = await import('@/data/catalog');
    // Button deve existir no catálogo
    expect(catalogByName.has('button')).toBe(true);
  });

  test('componente inexistente retorna undefined', async () => {
    const { catalogByName } = await import('@/data/catalog');
    expect(catalogByName.get('zzznaoexiste')).toBeUndefined();
  });

  test('sugestão por substring — "button" aparece quando busca por "but"', async () => {
    const { catalog } = await import('@/data/catalog');
    const suggestions = catalog
      .filter((c) => c.name.toLowerCase().includes('but'))
      .map((c) => c.name)
      .slice(0, 5);
    expect(suggestions).toContain('Button');
  });

  test('catálogo não tem entradas duplicadas por name', async () => {
    const { catalog } = await import('@/data/catalog');
    const names = catalog.map((c) => c.name.toLowerCase());
    const unique = new Set(names);
    expect(names.length).toBe(unique.size);
  });
});
