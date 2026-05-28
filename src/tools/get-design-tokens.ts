import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { VARIANTS_REACTIVE, VARIANTS_MATERIA, VARIANTS_ATIVIDADE, SIZES } from '@/data/catalog';

export function registerGetDesignTokens(server: McpServer): void {
  server.registerTool(
    'get_design_tokens',
    {
      description: 'Retorna os tokens de design: variantes de cor/estilo e tamanhos disponíveis no SigmaUI DS.',
      inputSchema: z.object({}),
      outputSchema: z.object({
        variantsReactive: z.array(z.string()),
        variantsMateria: z.array(z.string()),
        variantsAtividade: z.array(z.string()),
        sizes: z.array(z.string()),
      }),
    },
    async () => {
      const text = [
        '## Tokens de Design — SigmaUI DS',
        '',
        '### Variantes reativas (usam CSS variables do tema)',
        VARIANTS_REACTIVE.map((v) => `- \`${v}\``).join('\n'),
        '',
        '### Variantes de matéria',
        VARIANTS_MATERIA.map((v) => `- \`${v}\``).join('\n'),
        '',
        '### Variantes de atividade',
        VARIANTS_ATIVIDADE.map((v) => `- \`${v}\``).join('\n'),
        '',
        '### Tamanhos (ComponentSize)',
        SIZES.map((s) => `- \`${s}\``).join('\n'),
        '',
        '### Temas',
        '```ts',
        "import { injectTheme, themes } from '@bernoulli/sigmaui'",
        'injectTheme(themes.default)',
        '```',
      ].join('\n');

      return {
        content: [{ type: 'text' as const, text }],
        structuredContent: {
          variantsReactive: [...VARIANTS_REACTIVE],
          variantsMateria: [...VARIANTS_MATERIA],
          variantsAtividade: [...VARIANTS_ATIVIDADE],
          sizes: [...SIZES],
        },
      };
    },
  );
}
