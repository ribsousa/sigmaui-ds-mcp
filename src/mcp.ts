import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { version } from '../package.json';
import { registerListComponents } from '@/tools/list-components';
import { registerGetComponent } from '@/tools/get-component';
import { registerSearchComponents } from '@/tools/search-components';
import { registerGetUsageExample } from '@/tools/get-usage-example';
import { registerGetDesignTokens } from '@/tools/get-design-tokens';
import { registerGetFormPattern } from '@/tools/get-form-pattern';
import { registerSuggestComponents } from '@/tools/suggest-components';
import { registerCompareComponents } from '@/tools/compare-components';
import { registerGetDataTableColumns } from '@/tools/get-data-table-columns';
import { registerCatalogResource, registerComponentResource } from '@/resources/catalog';
import { registerImplementScreenPrompt, registerReviewComponentUsagePrompt, registerCreateFormPrompt, registerCurateCatalogEntryPrompt } from '@/prompts/templates';

export function buildMcpServer(): McpServer {
  const server = new McpServer({
    name: 'sigmaui-ds',
    version,
  });


  registerListComponents(server);
  registerGetComponent(server);
  registerSearchComponents(server);
  registerGetUsageExample(server);
  registerGetDesignTokens(server);
  registerGetFormPattern(server);
  registerSuggestComponents(server);
  registerCompareComponents(server);
  registerGetDataTableColumns(server);


  registerCatalogResource(server);
  registerComponentResource(server);


  registerImplementScreenPrompt(server);
  registerReviewComponentUsagePrompt(server);
  registerCreateFormPrompt(server);
  registerCurateCatalogEntryPrompt(server);

  return server;
}
