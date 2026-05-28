import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PACKAGE_NAME, STYLES_CSS } from '@/data/catalog';

const FIELD_TYPES = [
  'text', 'email', 'password', 'phone', 'number',
  'select', 'multiselect', 'date', 'switch', 'file', 'counter', 'textarea',
] as const;

type FieldType = typeof FIELD_TYPES[number];

function zodTypeFor(type: FieldType, required: boolean): string {
  const base = (() => {
    switch (type) {
      case 'number':
      case 'counter': return 'z.number()';
      case 'switch': return 'z.boolean()';
      case 'multiselect': return 'z.array(z.string())';
      case 'file': return 'z.instanceof(File).nullable()';
      default: return 'z.string()';
    }
  })();
  if (!required && type !== 'switch') return `${base}.optional()`;
  if (required && ['text', 'email', 'password', 'phone', 'select', 'date', 'textarea'].includes(type)) {
    return `${base}.min(1, 'Campo obrigatório')`;
  }
  return base;
}

function fieldTemplate(name: string, type: FieldType, label: string): string {
  switch (type) {
    case 'select':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <SigmaSelect v-bind="componentField">
              <SigmaSelectTrigger placeholder="Selecione..." />
              <SigmaSelectContent>
                <SigmaSelectItem value="op1">Opção 1</SigmaSelectItem>
              </SigmaSelectContent>
            </SigmaSelect>
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
    case 'multiselect':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <Multiselect v-bind="componentField" :options="[]" placeholder="Selecione..." />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
    case 'date':
      return `      <InputDatePicker name="${name}" label="${label}" />`;
    case 'switch':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormControl>
            <SigmaSwitch v-bind="componentField" :data="{ dataTestId: '${name}', label: '${label}' }" />
          </FormControl>
        </FormItem>
      </FormField>`;
    case 'file':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <Dropzone v-bind="componentField">
              <DropzoneEmptyState />
              <DropzoneContent />
            </Dropzone>
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
    case 'textarea':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <Textarea v-bind="componentField" placeholder="${label}" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
    case 'counter':
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <Counter v-bind="componentField" :min="0" :max="100" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
    default:
      return `      <FormField v-slot="{ componentField }" name="${name}">
        <FormItem>
          <FormLabel>${label}</FormLabel>
          <FormControl>
            <Input v-bind="componentField" type="${type}" placeholder="${label}" />
          </FormControl>
          <FormMessage />
        </FormItem>
      </FormField>`;
  }
}

interface ParsedField {
  name: string;
  type: FieldType;
  label: string;
  required: boolean;
}

function parseFields(fields: string): ParsedField[] {
  return fields.split(',').map((f) => {
    const trimmed = f.trim();
    const [nameType, ...rest] = trimmed.split(':');
    const name = nameType.trim();
    const typeStr = (rest.join(':').trim() || 'text') as FieldType;
    const required = !name.endsWith('?');
    const cleanName = name.replace('?', '');
    const label = cleanName.charAt(0).toUpperCase() + cleanName.slice(1).replace(/([A-Z])/g, ' $1');
    return { name: cleanName, type: typeStr, label, required };
  });
}

export function registerGetFormPattern(server: McpServer): void {
  server.registerTool(
    'get_form_pattern',
    {
      description: 'Gera scaffold completo de formulário com vee-validate + Zod + componentes SigmaUI DS.',
      inputSchema: z.object({
        fields: z
          .string()
          .describe('Campos no formato "nome: text, email: email, turma: select, ativo?: switch". Use ? para opcional.'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo.'),
        formTitle: z
          .string()
          .optional()
          .describe('Título do formulário (ex: "Cadastro de aluno").'),
      }),
    },
    async ({ fields, framework = 'vue', formTitle }) => {
      const parsed = parseFields(fields);
      const isNuxt = framework === 'nuxt';

      const schemaFields = parsed
        .map((f) => `  ${f.name}: ${zodTypeFor(f.type, f.required)},`)
        .join('\n');

      const templateFields = parsed
        .map((f) => fieldTemplate(f.name, f.type, f.label))
        .join('\n\n');

      const imports = isNuxt ? '' : `import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import {
  Form, FormField, FormItem, FormLabel, FormControl, FormMessage,
  Input, Button,
} from '${PACKAGE_NAME}'
import '${STYLES_CSS}'
`;

      const sfc = `<script setup lang="ts">
${imports}const schema = toTypedSchema(z.object({
${schemaFields}
}))

const { handleSubmit, isSubmitting } = useForm({ validationSchema: schema })

const onSubmit = handleSubmit(async (values) => {
  console.log(values)
})
</script>

<template>
  <form @submit="onSubmit" class="space-y-4 max-w-md">
${formTitle ? `    <h2 class="text-lg font-semibold">${formTitle}</h2>\n` : ''}${templateFields}

      <Button type="submit" :loading="isSubmitting">Salvar</Button>
  </form>
</template>`;

      return { content: [{ type: 'text' as const, text: sfc }] };
    },
  );
}
