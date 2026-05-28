import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { buildMcpServer } from '@/mcp';

// MCP spec: stdio servers MUST log to stderr to avoid corrupting JSON-RPC on stdout
console.log = (...args) => console.error(...args);
console.info = (...args) => console.error(...args);
console.warn = (...args) => console.error(...args);

const server = buildMcpServer();
const transport = new StdioServerTransport();

await server.connect(transport);
