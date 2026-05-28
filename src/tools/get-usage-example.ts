import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalogByName, PACKAGE_NAME, STYLES_CSS, STYLES_IMPORT } from '@/data/catalog';

const NUXT_STYLES_SETUP = `// nuxt.config.ts
export default defineNuxtConfig({
  css: ['${STYLES_CSS}'],
})`;

export function registerGetUsageExample(server: McpServer): void {
  server.registerTool(
    'get_usage_example',
    {
      description: 'Retorna o exemplo completo Vue SFC de um componente, pronto para copiar e adaptar.',
      inputSchema: z.object({
        name: z.string().describe('Nome do componente.'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo. "nuxt" omite imports (auto-import) e mostra config do nuxt.config.ts.'),
      }),
    },
    async ({ name, framework = 'vue' }) => {
      const component = catalogByName.get(name.toLowerCase());

      if (!component) {
        return {
          content: [{ type: 'text' as const, text: `Componente "${name}" não encontrado. Use search_components para buscar.` }],
          isError: true,
        };
      }

      const exportedNames = component.subComponents?.length
        ? [component.name, ...component.subComponents]
        : [component.name];

      const setupBlock =
        framework === 'nuxt'
          ? [
              '**Setup (nuxt.config.ts):**',
              '```ts',
              NUXT_STYLES_SETUP,
              '```',
              '',
              '> Componentes são auto-importados. Nenhum `import` manual necessário no SFC.',
            ].join('\n')
          : [
              '**Import:**',
              '```ts',
              `import { ${exportedNames.join(', ')} } from '${PACKAGE_NAME}'`,
              STYLES_IMPORT,
              '```',
            ].join('\n');

      const text = [
        `## Exemplo: ${component.name} (${framework})`,
        '',
        setupBlock,
        '',
        '**Exemplo completo:**',
        '```vue',
        component.example,
        '```',
      ].join('\n');

      return { content: [{ type: 'text' as const, text }] };
    },
  );
}
