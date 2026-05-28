Este projeto é um MCP Server (Model Context Protocol) que expõe os componentes do SigmaUI DS para assistentes de IA.

## Stack
- Runtime: Bun
- Framework HTTP: Hono + @hono/mcp
- SDK: @modelcontextprotocol/sdk
- Validação: Zod v4
- Curadoria: AI SDK (Vercel) com Google Gemini como provider padrão

## Convenções
- TypeScript strict, ESNext
- Imports usam alias @/ para src/
- Mensagens e descrições em português
- Nomes de tools/prompts/variáveis em inglês

## Comandos
- `bun run dev` — servidor HTTP com hot-reload
- `bun run catalog:generate` — gera/atualiza catálogo de componentes
- `bun test` — executa testes

## Estrutura
- src/tools/ — ferramentas MCP (list, get, search, usage, tokens)
- src/prompts/ — prompts MCP (implement_screen, create_form, review, curate)
- src/resources/ — resources MCP (sigmaui://catalog, sigmaui://component/{name})
- src/data/catalog.ts — catálogo de componentes (gerado + curado)
- scripts/generate-catalog.ts — extrator + curadoria automática via AI SDK
