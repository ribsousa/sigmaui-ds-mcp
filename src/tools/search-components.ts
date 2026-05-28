import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalog } from '@/data/catalog';
import type { ComponentInfo } from '@/types';

function matchesQuery(c: ComponentInfo, q: string): boolean {
  return (
    c.name.toLowerCase().includes(q) ||
    c.description.toLowerCase().includes(q) ||
    c.category.toLowerCase().includes(q) ||
    c.props.some((p) => p.description.toLowerCase().includes(q))
  );
}

export function registerSearchComponents(server: McpServer): void {
  server.registerTool(
    'search_components',
    {
      description: 'Busca componentes por nome, descrição ou funcionalidade para um caso de uso específico.',
      inputSchema: z.object({
        query: z
          .string()
          .min(2)
          .describe('Termo de busca (ex: "tabela", "formulário", "notificação", "modal").'),
      }),
    },
    async ({ query }) => {
      const q = query.toLowerCase();
      const results = catalog.filter((c) => matchesQuery(c, q));

      if (!results.length) {
        return {
          content: [
            {
              type: 'text' as const,
              text: `Nenhum componente encontrado para "${query}".\nTente: botão, input, select, tabela, modal, toast, navegação, card, gráfico.`,
            },
          ],
        };
      }

      const lines = results.map(
        (c) => `- **${c.name}** (${c.category}): ${c.description.slice(0, 120)}`,
      );

      return {
        content: [
          {
            type: 'text' as const,
            text: `## Resultados para "${query}" (${results.length})\n\n${lines.join('\n')}\n\nUse get_component para detalhes completos.`,
          },
        ],
      };
    },
  );
}
