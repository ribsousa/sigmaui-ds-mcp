import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

const COLUMN_TYPES = ['text', 'number', 'date', 'boolean', 'badge', 'actions'] as const;
type ColumnType = typeof COLUMN_TYPES[number];

interface ParsedColumn {
  key: string;
  header: string;
  type: ColumnType;
}

function parseColumns(columns: string): ParsedColumn[] {
  return columns.split(',').map((col) => {
    const trimmed = col.trim();
    const [keyType, ...rest] = trimmed.split(':');
    const key = keyType.trim();
    const type = (rest.join(':').trim() || 'text') as ColumnType;
    const header = key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
    return { key, header, type };
  });
}

function columnDefFor(col: ParsedColumn): string {
  switch (col.type) {
    case 'number':
      return `  {
    accessorKey: '${col.key}',
    header: '${col.header}',
    cell: ({ row }) => h('span', { class: 'font-mono' }, row.getValue('${col.key}')),
  }`;
    case 'date':
      return `  {
    accessorKey: '${col.key}',
    header: '${col.header}',
    cell: ({ row }) => {
      const date = row.getValue<string>('${col.key}')
      return h('span', new Date(date).toLocaleDateString('pt-BR'))
    },
  }`;
    case 'boolean':
      return `  {
    accessorKey: '${col.key}',
    header: '${col.header}',
    cell: ({ row }) => h(Chip, {
      label: row.getValue('${col.key}') ? 'Sim' : 'Não',
      color: row.getValue('${col.key}') ? 'success' : 'default',
      size: 'sm',
    }),
  }`;
    case 'badge':
      return `  {
    accessorKey: '${col.key}',
    header: '${col.header}',
    cell: ({ row }) => h(Chip, {
      label: row.getValue('${col.key}'),
      size: 'sm',
    }),
  }`;
    case 'actions':
      return `  {
    id: 'actions',
    header: '',
    cell: ({ row }) => h('div', { class: 'flex gap-2' }, [
      h(Button, { size: 'sm', variant: 'ghost', onClick: () => handleEdit(row.original) }, () => 'Editar'),
      h(Button, { size: 'sm', variant: 'ghost', class: 'text-destructive', onClick: () => handleDelete(row.original) }, () => 'Excluir'),
    ]),
  }`;
    default:
      return `  {
    accessorKey: '${col.key}',
    header: '${col.header}',
  }`;
  }
}

export function registerGetDataTableColumns(server: McpServer): void {
  server.registerTool(
    'get_data_table_columns',
    {
      description: 'Gera o array ColumnDef[] para o DataTable do SigmaUI DS a partir de uma descrição de campos.',
      inputSchema: z.object({
        typeName: z
          .string()
          .describe('Nome da interface TypeScript dos dados (ex: "Aluno", "Produto").'),
        columns: z
          .string()
          .describe('Campos no formato "nome: text, nota: number, ativo: boolean, status: badge, acoes: actions". Tipos: text, number, date, boolean, badge, actions.'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo.'),
      }),
    },
    async ({ typeName, columns, framework = 'vue' }) => {
      const parsed = parseColumns(columns);
      const isNuxt = framework === 'nuxt';

      const columnDefs = parsed.map(columnDefFor).join(',\n\n');

      const imports = isNuxt
        ? `import { h } from 'vue'
import type { ColumnDef } from '@tanstack/vue-table'`
        : `import { h } from 'vue'
import type { ColumnDef } from '@tanstack/vue-table'
import { DataTable, Button, Chip } from '@bernoulli/sigmaui'`;

      const interfaceFields = parsed
        .filter((c) => c.type !== 'actions')
        .map((c) => {
          const tsType = c.type === 'number' ? 'number' : c.type === 'boolean' ? 'boolean' : 'string';
          return `  ${c.key}: ${tsType}`;
        })
        .join('\n');

      const sfc = `<script setup lang="ts">
${imports}

interface ${typeName} {
${interfaceFields}
}

const columns: ColumnDef<${typeName}>[] = [
${columnDefs},
]

// TODO: substituir por dados reais
const data: ${typeName}[] = []
${parsed.some((c) => c.type === 'actions') ? `
function handleEdit(item: ${typeName}) {
  console.log('edit', item)
}

function handleDelete(item: ${typeName}) {
  console.log('delete', item)
}` : ''}
</script>

<template>
  <DataTable :data="data" :columns="columns" show-pagination />
</template>`;

      return { content: [{ type: 'text' as const, text: sfc }] };
    },
  );
}
