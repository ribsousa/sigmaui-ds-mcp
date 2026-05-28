import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { catalog, catalogByName } from '@/data/catalog';

export function registerCatalogResource(server: McpServer): void {
  server.registerResource(
    'catalog',
    'sigmaui://catalog',
    {
      description: 'Catálogo JSON com todos os componentes do SigmaUI DS.',
      mimeType: 'application/json',
    },
    async () => ({
      contents: [
        {
          uri: 'sigmaui://catalog',
          mimeType: 'application/json',
          text: JSON.stringify(
            catalog.map((c) => ({
              name: c.name,
              category: c.category,
              description: c.description,
              subComponents: c.subComponents,
              propsCount: c.props.length,
            })),
            null,
            2,
          ),
        },
      ],
    }),
  );
}

export function registerComponentResource(server: McpServer): void {
  server.registerResource(
    'component',
    new ResourceTemplate('sigmaui://component/{name}', {
      list: async () => ({
        resources: catalog.map((c) => ({
          uri: `sigmaui://component/${c.name}`,
          name: c.name,
          description: c.description,
          mimeType: 'application/json',
        })),
      }),
    }),
    {
      description: 'Detalhes de um componente específico.',
      mimeType: 'application/json',
    },
    async (uri, { name }) => {
      const componentName = decodeURIComponent(name as string);
      const component = catalogByName.get(componentName.toLowerCase());

      const text = component
        ? JSON.stringify(component, null, 2)
        : JSON.stringify({ error: `Componente "${componentName}" não encontrado.` });

      return {
        contents: [{ uri: uri.href, mimeType: 'application/json', text }],
      };
    },
  );
}
