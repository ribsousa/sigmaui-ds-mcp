import { createApp } from '@/app';
import { PORT } from '@/config';

const app = createApp();

console.log(`🚀 SigmaUI DS MCP Server rodando em http://localhost:${PORT}`);
console.log(`   MCP endpoint : http://localhost:${PORT}/mcp`);
console.log(`   Health check : http://localhost:${PORT}/health`);
console.log(`   Inspector    : bun run inspect`);

const server = Bun.serve({ port: PORT, fetch: app.fetch });

// Graceful shutdown (MCP spec §Lifecycle, Bun docs §OS signals)
function shutdown() {
  console.log('\n🛑 Shutting down...');
  server.stop();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
