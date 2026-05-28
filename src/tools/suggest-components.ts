import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { catalog } from '@/data/catalog';

const KEYWORD_MAP: Record<string, string[]> = {
  formulário: ['Input', 'Button', 'FormControl', 'SigmaSelect', 'Multiselect', 'SigmaSwitch', 'InputDatePicker', 'Textarea'],
  form: ['Input', 'Button', 'FormControl', 'SigmaSelect', 'Multiselect', 'SigmaSwitch', 'InputDatePicker', 'Textarea'],
  tabela: ['DataTable', 'Pagination', 'TableCellWithTooltip', 'Button', 'Chip'],
  table: ['DataTable', 'Pagination', 'TableCellWithTooltip', 'Button', 'Chip'],
  listagem: ['DataTable', 'Pagination', 'Input', 'Button', 'Chip', 'Card'],
  modal: ['Dialog', 'Button', 'AlertDialog'],
  dialog: ['Dialog', 'Button', 'AlertDialog'],
  navegação: ['Sidebar', 'SigmaSidebar', 'Tabs', 'Breadcrumb', 'Stepper', 'Pagination'],
  navigation: ['Sidebar', 'SigmaSidebar', 'Tabs', 'Breadcrumb', 'Stepper', 'Pagination'],
  notificação: ['Sonner', 'Alert', 'Banner'],
  toast: ['Sonner'],
  card: ['Card', 'CardGroup', 'NavigationCard', 'ContentItem'],
  filtro: ['Input', 'SigmaSelect', 'Multiselect', 'Chip', 'RangeDatePicker'],
  filter: ['Input', 'SigmaSelect', 'Multiselect', 'Chip', 'RangeDatePicker'],
  upload: ['Dropzone', 'Button'],
  gráfico: ['BarChart', 'PieChart'],
  chart: ['BarChart', 'PieChart'],
  menu: ['DropdownMenu', 'ContextMenu', 'MenuPopover', 'Menubar'],
  painel: ['Panel', 'Card', 'Sheet'],
  dashboard: ['Card', 'BarChart', 'PieChart', 'DataTable', 'Chip', 'Badge'],
  configuração: ['Tabs', 'SigmaSwitch', 'Input', 'SigmaSelect', 'Button', 'Card'],
  settings: ['Tabs', 'SigmaSwitch', 'Input', 'SigmaSelect', 'Button', 'Card'],
  login: ['Input', 'Button', 'Card'],
  cadastro: ['Input', 'Button', 'Card', 'FormControl', 'SigmaSelect', 'InputDatePicker'],
};

function suggestFromDescription(description: string): Set<string> {
  const lower = description.toLowerCase();
  const suggestions = new Set<string>();

  for (const [keyword, components] of Object.entries(KEYWORD_MAP)) {
    if (lower.includes(keyword)) {
      for (const c of components) suggestions.add(c);
    }
  }

  return suggestions;
}

export function registerSuggestComponents(server: McpServer): void {
  server.registerTool(
    'suggest_components',
    {
      description: 'Sugere componentes do SigmaUI DS para um caso de uso descrito em linguagem natural.',
      inputSchema: z.object({
        description: z
          .string()
          .describe('Descrição da UI desejada (ex: "tabela de alunos com filtros e paginação", "formulário de cadastro com upload").'),
      }),
    },
    async ({ description }) => {
      const suggested = suggestFromDescription(description);

      if (!suggested.size) {
        return {
          content: [{
            type: 'text' as const,
            text: `Não encontrei sugestões específicas para "${description}".\nUse search_components para buscar por termos específicos ou list_components para ver todos.`,
          }],
        };
      }

      const components = catalog.filter((c) => suggested.has(c.name));
      const lines = components.map(
        (c) => `- **${c.name}** (${c.category}): ${c.description.slice(0, 100)}`,
      );

      const text = [
        `## Componentes sugeridos para: "${description}"`,
        '',
        ...lines,
        '',
        'Use `get_component` para detalhes completos de cada um.',
      ].join('\n');

      return { content: [{ type: 'text' as const, text }] };
    },
  );
}
