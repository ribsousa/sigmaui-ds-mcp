import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalog, catalogByName } from '@/data/catalog';
import type { ComponentInfo } from '@/types';

function formatComponentMd(c: ComponentInfo): string {
  const lines: string[] = [
    `# ${c.name}`,
    `**Categoria:** ${c.category}`,
    `**Descrição:** ${c.description}`,
    '',
  ];

  if (c.whenToUse || c.whenNotToUse) {
    lines.push('## Quando usar');
    if (c.whenToUse) lines.push(`✅ ${c.whenToUse}`);
    if (c.whenNotToUse) lines.push(`❌ ${c.whenNotToUse}`);
    lines.push('');
  }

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

function buildNotFoundMessage(name: string): string {
  const suggestions = catalog
    .filter((c) => c.name.toLowerCase().includes(name.toLowerCase()))
    .map((c) => c.name)
    .slice(0, 5);

  const hint = suggestions.length
    ? `\nComponentes similares: ${suggestions.join(', ')}`
    : '\nUse list_components para ver todos os componentes disponíveis.';

  return `Componente "${name}" não encontrado.${hint}`;
}

export function registerGetComponent(server: McpServer): void {
  server.registerTool(
    'get_component',
    {
      description: 'Retorna documentação completa de um componente: props, eventos, slots, notas e exemplo Vue SFC.',
      inputSchema: z.object({
        name: z.string().describe('Nome do componente (ex: "Button", "DataTable"). Case-insensitive.'),
      }),
    },
    async ({ name }) => {
      const component = catalogByName.get(name.toLowerCase());

      if (!component) {
        return {
          content: [{ type: 'text' as const, text: buildNotFoundMessage(name) }],
          isError: true,
        };
      }

      return { content: [{ type: 'text' as const, text: formatComponentMd(component) }] };
    },
  );
}
