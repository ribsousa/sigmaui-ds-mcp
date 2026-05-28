import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalog, catalogByCategory } from '@/data/catalog';
import { CATEGORY_VALUES } from '@/types';
import type { ComponentCategory } from '@/types';

export function registerListComponents(server: McpServer): void {
  server.registerTool(
    'list_components',
    {
      description: 'Lista todos os componentes do SigmaUI DS, opcionalmente filtrados por categoria.',
      inputSchema: z.object({
        category: z
          .enum(CATEGORY_VALUES)
          .optional()
          .describe('Filtra por categoria. Omita para listar todos.'),
      }),
      outputSchema: z.object({
        components: z.array(z.object({
          name: z.string(),
          category: z.string(),
          description: z.string(),
        })),
      }),
    },
    async ({ category }) => {
      const items = category
        ? (catalogByCategory[category as ComponentCategory] ?? [])
        : catalog;

      if (!items.length) {
        return {
          content: [{ type: 'text' as const, text: `Nenhum componente encontrado para a categoria "${category}".` }],
        };
      }

      const header = category
        ? `## Componentes — ${category} (${items.length})\n`
        : `## Todos os componentes do SigmaUI DS (${items.length})\n`;

      const lines = items.map(
        (c) => `- **${c.name}** (${c.category}): ${c.description.slice(0, 110)}${c.description.length > 110 ? '…' : ''}`,
      );

      return {
        content: [{ type: 'text' as const, text: header + lines.join('\n') }],
        structuredContent: {
          components: items.map((c) => ({
            name: c.name,
            category: c.category,
            description: c.description,
          })),
        },
      };
    },
  );
}
