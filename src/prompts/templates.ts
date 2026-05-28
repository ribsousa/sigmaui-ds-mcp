import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PACKAGE_NAME, STYLES_CSS, STYLES_IMPORT } from '@/data/catalog';

function buildImplementScreenText(
  screen_description: string,
  framework: 'vue' | 'nuxt',
  components_hint?: string,
): string {
  const isNuxt = framework === 'nuxt';
  const frameworkLabel = isNuxt ? 'Nuxt 3' : 'Vue 3';
  const importNote = isNuxt
    ? `- Componentes são **auto-importados** — não adicione \`import\` manual de \`${PACKAGE_NAME}\` nos SFCs`
    : `- Importe tudo de \`${PACKAGE_NAME}\``;
  const stylesNote = isNuxt
    ? `- Estilos no \`nuxt.config.ts\`: \`css: ['${STYLES_CSS}']\``
    : `- Inclua \`${STYLES_IMPORT}\` no entry point (\`main.ts\`)`;
  const sonnerNote = isNuxt
    ? '- Notificações: função toast() + <Sonner /> em `app.vue` ou em `layouts/default.vue`'
    : '- Notificações: função toast() + <Sonner /> no layout raiz';

  return [
    `Implemente uma tela ${frameworkLabel} com TypeScript usando exclusivamente os componentes do SigmaUI DS (${PACKAGE_NAME}).`,
    '',
    `**Tela:** ${screen_description}`,
    components_hint ? `**Componentes sugeridos:** ${components_hint}` : '',
    '',
    '**Requisitos:**',
    '- Use `<script setup lang="ts">`',
    importNote,
    stylesNote,
    '- Siga o padrão de composição com sub-componentes (Card > CardHeader > CardTitle)',
    '- Use as variantes do sistema: primary, secondary, destructive, success, attention',
    '- Formulários: vee-validate + zod — hierarquia: FormField > FormItem > FormLabel > FormControl > [input] + FormMessage; use v-bind="componentField" nos inputs (não v-model direto)',
    '- Fora de formulários (filtros, busca): use v-model normalmente',
    sonnerNote,
    '- Adicione :loading nos botões de ação',
    '- Sem <style> inline — use Tailwind CSS 4',
  ].filter(Boolean).join('\n');
}

export function registerImplementScreenPrompt(server: McpServer): void {
  server.registerPrompt(
    'implement_screen',
    {
      title: 'Implementar Tela',
      description: 'Gera prompt detalhado para implementar uma tela Vue 3 ou Nuxt 3 usando os componentes do SigmaUI DS.',
      argsSchema: {
        screen_description: z
          .string()
          .describe('Descrição da tela (ex: "listagem de alunos com filtros e paginação").'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo: "vue" (padrão) ou "nuxt" (ajusta imports e config de estilos).'),
        components_hint: z
          .string()
          .optional()
          .describe('Componentes sugeridos (ex: "DataTable, Pagination, Input").'),
      },
    },
    ({ screen_description, framework = 'vue', components_hint }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: buildImplementScreenText(screen_description, framework, components_hint),
          },
        },
      ],
    }),
  );
}

function buildCreateFormText(
  form_description: string,
  framework: 'vue' | 'nuxt',
  fields: string,
  mode: 'create' | 'edit',
  submit_action?: string,
): string {
  const isNuxt = framework === 'nuxt';
  const frameworkLabel = isNuxt ? 'Nuxt 3' : 'Vue 3';
  const isEdit = mode === 'edit';

  const importNote = isNuxt
    ? `- Componentes são **auto-importados** — não adicione \`import\` manual de \`${PACKAGE_NAME}\` nos SFCs`
    : `- Importe os componentes de \`${PACKAGE_NAME}\``;
  const stylesNote = isNuxt
    ? `- Estilos no \`nuxt.config.ts\`: \`css: ['${STYLES_CSS}']\``
    : `- Inclua \`${STYLES_IMPORT}\` no entry point (\`main.ts\`)`;
  const initialValuesNote = isEdit
    ? [
        '- Receba os dados de edição como prop tipada',
        '- Para dados já disponíveis no mount: passe `initialValues` ao `useForm({ validationSchema: toTypedSchema(formSchema), initialValues })`',
        '- Para dados assíncronos (fetch após mount): use `resetForm({ values: dados })` após carregar — `resetForm` limpa flags dirty/touched; `setValues` não faz isso',
      ].join('\n')
    : '- Configure `useForm({ validationSchema: toTypedSchema(formSchema) })`';

  return [
    `Crie um formulário ${frameworkLabel} com TypeScript usando exclusivamente os componentes do SigmaUI DS (${PACKAGE_NAME}).`,
    '',
    `**Formulário:** ${form_description}`,
    `**Modo:** ${isEdit ? 'edição — recebe dados iniciais via prop `initialValues`' : 'criação'}`,
    submit_action ? `**Ação de submit:** ${submit_action}` : '',
    `**Campos:** ${fields}`,
    '',
    '**Requisitos:**',
    '- Use `<script setup lang="ts">`',
    importNote,
    stylesNote,
    '- Importe `useForm` de `vee-validate` e `toTypedSchema` de `@vee-validate/zod`',
    '- Defina `formSchema` com `z.object({...})` validando cada campo conforme seu tipo',
    initialValuesNote,
    '- Desestruture `{ handleSubmit, isSubmitting }` do `useForm()`',
    '- Defina o submit handler via `handleSubmit` — passe a função retornada ao `@submit` do `<Form>`:',
    '```ts',
    'const onSubmit = handleSubmit(async (values, actions) => {',
    '  const response = await api.post(\'/endpoint\', values)',
    '  if (response.errors) {',
    '    // campo único: actions.setFieldError(\'campo\', \'mensagem\')',
    '    actions.setErrors(response.errors) // múltiplos campos do servidor',
    '    return',
    '  }',
    isEdit
      ? '  // modo edição: emitir evento ou atualizar store conforme necessário'
      : '  actions.resetForm() // limpa o formulário após criação bem-sucedida',
    '})',
    '```',
    '- Use `<Form @submit="onSubmit">` (componente Form de `@bernoulli/sigmaui`) — funciona com a função retornada por `handleSubmit`',
    '',
    '**Estrutura obrigatória de cada campo:**',
    '```vue',
    '<FormField v-slot="{ componentField }" name="[nome_do_campo]">',
    '  <FormItem>',
    '    <FormLabel>Rótulo</FormLabel>',
    '    <FormControl>',
    '      <!-- componente aqui -->',
    '    </FormControl>',
    '    <FormMessage />',
    '  </FormItem>',
    '</FormField>',
    '```',
    '',
    '**Mapeamento de tipo de campo para componente:**',
    '- `text` / `email` / `password` / `phone` / `number` → `<Input :type="[tipo]" v-bind="componentField" />`',
    '- `select` → `<SigmaSelect v-bind="componentField"><SigmaSelectTrigger placeholder="Selecione..." label="Rótulo" /><SigmaSelectContent><SigmaSelectItem v-for="item in items" :key="item.value" :value="item.value">{{ item.label }}</SigmaSelectItem></SigmaSelectContent></SigmaSelect>` — `placeholder` e `label` ficam em `SigmaSelectTrigger`, não em `SigmaSelect`',
    '- `multiselect` → `<Multiselect :items="[{ value, label }]" v-bind="componentField" />`',
    '- `date` → `<InputDatePicker name="[campo]" label="..." />` — vai direto dentro de `<Form>`, **sem** `<FormField>` wrapper; o `name` conecta ao schema Zod automaticamente',
    '- `switch` / `toggle` → `<SigmaSwitch :data="{ dataTestId: \'form-[campo]\', label: \'...\' }" v-bind="componentField" />` — SigmaSwitch suporta v-model (modelValue + onUpdate:modelValue), então componentField funciona diretamente',
    '- `file` → `<Dropzone :accept="{ \'image/*\': [] }" :max-files="1" @drop="(files) => componentField[\'onUpdate:modelValue\'](files[0])"><DropzoneEmptyState /><DropzoneContent /></Dropzone>` — `DropzoneEmptyState` e `DropzoneContent` são filhos obrigatórios',
    '- `counter` → `<Counter :data="{ variant: \'primary\', min: 0, step: 1 }" v-bind="componentField" />`',
    '',
    '**Botão de submit:**',
    '- `<Button type="submit" variant="primary" :loading="isSubmitting">Salvar</Button>`',
    '- Sem `<style>` inline — use Tailwind CSS 4',
  ].filter(Boolean).join('\n');
}

export function registerCreateFormPrompt(server: McpServer): void {
  server.registerPrompt(
    'create_form',
    {
      title: 'Criar Formulário',
      description: 'Gera prompt detalhado para criar um formulário Vue 3 ou Nuxt 3 com vee-validate + Zod usando os componentes do SigmaUI DS.',
      argsSchema: {
        form_description: z
          .string()
          .describe('Descrição do formulário (ex: "Cadastro de aluno com nome, e-mail e turma").'),
        fields: z
          .string()
          .describe('Campos separados por vírgula com tipo (ex: "nome: text, email: email, turma: select, ativo: switch, nascimento: date").'),
        mode: z
          .enum(['create', 'edit'])
          .optional()
          .default('create')
          .describe('Modo do formulário: "create" (padrão) para criação ou "edit" para edição com `initialValues`.'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo: "vue" (padrão) ou "nuxt" (ajusta imports e config de estilos).'),
        submit_action: z
          .string()
          .optional()
          .describe('Descrição da ação de submit (ex: "Salvar aluno via POST /api/alunos").'),
      },
    },
    ({ form_description, fields, mode = 'create', framework = 'vue', submit_action }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: buildCreateFormText(form_description, framework, fields, mode, submit_action),
          },
        },
      ],
    }),
  );
}

function buildCurateCatalogText(
  component_name: string,
  vue_source: string,
  current_entry: string,
  stories_source?: string,
): string {
  return [
    `Faça a curadoria da entrada do catálogo do SigmaUI DS para o componente **${component_name}**.`,
    '',
    '## Entrada atual (auto-gerada)',
    '```typescript',
    current_entry.trim(),
    '```',
    '',
    '## Código-fonte Vue (.vue)',
    '```vue',
    vue_source.trim(),
    '```',
    ...(stories_source
      ? ['', '## Stories (.stories.ts)', '```typescript', stories_source.trim(), '```']
      : []),
    '',
    '## Checklist de curadoria',
    '',
    '### 1. Nome (`name`)',
    '- O componente gerado é o **componente raiz público** ou um sub-componente interno?',
    '- Sub-componentes (ex: CalendarGridRow, DropzoneEmptyState, CardDescription) **não devem** ser entradas independentes no catálogo.',
    '- Se for sub-componente: indique qual é o componente raiz correto e que esta entrada deve ser removida.',
    '- Se o nome estiver errado (ex: gerado pelo nome da story em vez do .vue): corrija para o nome real do componente Vue.',
    '',
    '### 2. Props',
    '- Substitua todos os tipos `unknown` pelos tipos TypeScript reais (leia a interface Props ou arquivo types.ts).',
    '- Verifique se `required: true/false` está correto (campos sem `?` são obrigatórios).',
    '- Documente `default` onde aplicável.',
    '- Para props do tipo objeto (ex: `data: CardGroupData`), liste as sub-propriedades relevantes como entradas adicionais.',
    '',
    '### 3. Exemplo (`example`)',
    '- O exemplo deve ser um SFC Vue completo e funcional — sem variáveis indefinidas (`args`, `modelValue`, `sampleCards`, etc.).',
    `- Inclua \`import { ${component_name} } from '${PACKAGE_NAME}'\` no \`<script setup>\`.`,
    '- Mostre o caso de uso mais comum, não apenas o mínimo.',
    '- Para componentes com sub-componentes obrigatórios (ex: Dropzone), inclua todos os filhos necessários.',
    '',
    '### 4. Descrição (`description`)',
    '- Deve ser em português, objetiva e descritiva do propósito do componente.',
    '- Evite frases genéricas como "Componente X do SigmaUI DS.".',
    '',
    '### 5. `subComponents`',
    '- Liste apenas os sub-componentes **exportados publicamente** pelo `index.ts` do componente.',
    '- Não liste sub-componentes internos de reka-ui ou outros que não sejam usados diretamente.',
    '',
    '### 6. `notes` (opcional mas recomendado)',
    '- Adicione notas quando houver restrições de uso, padrões obrigatórios ou comportamentos não óbvios.',
    '- Exemplos: "Requer X dentro de Y", "Use Z ao invés de W para formulários", "Monte uma única vez no layout raiz".',
    '',
    '## Saída esperada',
    'Retorne **apenas** o bloco TypeScript corrigido da `ComponentInfo`, pronto para colar em `src/data/catalog.ts`:',
    '```typescript',
    `const ${component_name.charAt(0).toLowerCase() + component_name.slice(1)}: ComponentInfo = {`,
    '  // ... campos corrigidos',
    '};',
    '```',
    '',
    'Se o componente for um sub-componente que não deve estar no catálogo, responda apenas:',
    `> ❌ \`${component_name}\` é sub-componente de \`[NomeDoComponentePai]\` — remover do catálogo.`,
  ].join('\n');
}

export function registerCurateCatalogEntryPrompt(server: McpServer): void {
  server.registerPrompt(
    'curate_catalog_entry',
    {
      title: 'Curar Entrada do Catálogo',
      description: 'Guia a curadoria de uma entrada auto-gerada do catálogo: corrige nome, tipos, exemplo, descrição e sub-componentes.',
      argsSchema: {
        component_name: z
          .string()
          .describe('Nome do componente gerado (ex: "CalendarGridRow", "Dropzone", "PieChart").'),
        vue_source: z
          .string()
          .describe('Conteúdo do arquivo .vue principal do componente.'),
        current_entry: z
          .string()
          .describe('Conteúdo atual da entrada no catalog.ts (o bloco const xxx: ComponentInfo = {...}).'),
        stories_source: z
          .string()
          .optional()
          .describe('Conteúdo do arquivo .stories.ts (opcional, melhora extração de props e examples).'),
      },
    },
    ({ component_name, vue_source, current_entry, stories_source }) => ({
      messages: [
        {
          role: 'user' as const,
          content: {
            type: 'text' as const,
            text: buildCurateCatalogText(component_name, vue_source, current_entry, stories_source),
          },
        },
      ],
    }),
  );
}

export function registerReviewComponentUsagePrompt(server: McpServer): void {
  server.registerPrompt(
    'review_component_usage',
    {
      title: 'Revisar Uso de Componentes',
      description: 'Revisa se um trecho de código Vue/Nuxt está usando os componentes do SigmaUI DS corretamente.',
      argsSchema: {
        code: z.string().describe('Código Vue SFC a ser revisado.'),
        framework: z
          .enum(['vue', 'nuxt'])
          .optional()
          .default('vue')
          .describe('Framework alvo: "vue" (padrão) ou "nuxt" (ignora imports ausentes, pois são auto-importados).'),
      },
    },
    ({ code, framework = 'vue' }) => {
      const isNuxt = framework === 'nuxt';
      const importsCheck = isNuxt
        ? `5. Imports de \`${PACKAGE_NAME}\` — **ignorar**: Nuxt usa auto-import, não é necessário importar manualmente`
        : `5. Imports faltantes de \`${PACKAGE_NAME}\``;

      return {
        messages: [
          {
            role: 'user' as const,
            content: {
              type: 'text' as const,
              text: [
                `Revise o código ${isNuxt ? 'Nuxt 3' : 'Vue 3'} abaixo verificando o uso correto dos componentes do SigmaUI DS:`,
                '',
                '```vue',
                code,
                '```',
                '',
                'Verifique:',
                '1. Props obrigatórias ausentes',
                '2. Variantes/tamanhos inexistentes no sistema',
                '3. Eventos ouvidos incorretamente',
                '4. Sub-componentes faltando (ex: Card sem CardContent)',
                importsCheck,
                '6. Padrões incorretos de formulário vee-validate/zod: v-model direto dentro de FormField (deve ser v-bind="componentField"), input sem FormControl pai, handleSubmit ausente no submit handler, FormField sem name correspondendo ao schema Zod, SigmaSelectTrigger sem placeholder/label, Dropzone sem DropzoneEmptyState/DropzoneContent filhos',
              ].join('\n'),
            },
          },
        ],
      };
    },
  );
}
