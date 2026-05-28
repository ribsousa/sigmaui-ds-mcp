import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalogByName } from '@/data/catalog';

export function registerCompareComponents(server: McpServer): void {
  server.registerTool(
    'compare_components',
    {
      description: 'Compara dois componentes do SigmaUI DS lado a lado — props, uso recomendado e diferenças.',
      inputSchema: z.object({
        component_a: z.string().describe('Nome do primeiro componente (ex: "Select").'),
        component_b: z.string().describe('Nome do segundo componente (ex: "SigmaSelect").'),
      }),
    },
    async ({ component_a, component_b }) => {
      const a = catalogByName.get(component_a.toLowerCase());
      const b = catalogByName.get(component_b.toLowerCase());

      if (!a || !b) {
        const missing = [!a && component_a, !b && component_b].filter(Boolean).join(', ');
        return {
          content: [{ type: 'text' as const, text: `Componente(s) não encontrado(s): ${missing}. Use list_components para ver os disponíveis.` }],
          isError: true,
        };
      }

      const propsA = new Set(a.props.map((p) => p.name));
      const propsB = new Set(b.props.map((p) => p.name));
      const shared = a.props.filter((p) => propsB.has(p.name)).map((p) => p.name);
      const onlyA = a.props.filter((p) => !propsB.has(p.name)).map((p) => p.name);
      const onlyB = b.props.filter((p) => !propsA.has(p.name)).map((p) => p.name);

      const lines = [
        `## ${a.name} vs ${b.name}`,
        '',
        `| | **${a.name}** | **${b.name}** |`,
        '|---|---|---|',
        `| Categoria | ${a.category} | ${b.category} |`,
        `| Sub-componentes | ${a.subComponents?.length ?? 0} | ${b.subComponents?.length ?? 0} |`,
        `| Props | ${a.props.length} | ${b.props.length} |`,
        `| Eventos | ${a.events?.length ?? 0} | ${b.events?.length ?? 0} |`,
        `| Slots | ${a.slots?.length ?? 0} | ${b.slots?.length ?? 0} |`,
        '',
        `### Descrições`,
        `- **${a.name}:** ${a.description}`,
        `- **${b.name}:** ${b.description}`,
        '',
      ];

      if (a.whenToUse || b.whenToUse) {
        lines.push('### Quando usar');
        if (a.whenToUse) lines.push(`- **${a.name}:** ${a.whenToUse}`);
        if (b.whenToUse) lines.push(`- **${b.name}:** ${b.whenToUse}`);
        lines.push('');
      }

      if (a.whenNotToUse || b.whenNotToUse) {
        lines.push('### Quando NÃO usar');
        if (a.whenNotToUse) lines.push(`- **${a.name}:** ${a.whenNotToUse}`);
        if (b.whenNotToUse) lines.push(`- **${b.name}:** ${b.whenNotToUse}`);
        lines.push('');
      }

      lines.push(
        '### Props',
        `- **Compartilhadas (${shared.length}):** ${shared.join(', ') || '—'}`,
        `- **Só em ${a.name} (${onlyA.length}):** ${onlyA.join(', ') || '—'}`,
        `- **Só em ${b.name} (${onlyB.length}):** ${onlyB.join(', ') || '—'}`,
      );

      return { content: [{ type: 'text' as const, text: lines.join('\n') }] };
    },
  );
}
