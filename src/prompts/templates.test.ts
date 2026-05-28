import { describe, test, expect, mock, beforeEach } from 'bun:test';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  registerImplementScreenPrompt,
  registerCreateFormPrompt,
  registerReviewComponentUsagePrompt,
  registerCurateCatalogEntryPrompt,
} from './templates';
import { PACKAGE_NAME, STYLES_CSS, STYLES_IMPORT } from '@/data/catalog';

// Extrai o texto gerado chamando o handler registrado
function capturePromptText(
  register: (server: McpServer) => void,
  args: Record<string, string>,
): string {
  let capturedText = '';
  const server = {
    registerPrompt: (_name: string, _schema: unknown, handler: (a: Record<string, string>) => { messages: { content: { text: string } }[] }) => {
      const result = handler(args);
      capturedText = result.messages[0].content.text;
    },
  } as unknown as McpServer;
  register(server);
  return capturedText;
}

// ─── implement_screen ────────────────────────────────────────────────────────

describe('implement_screen', () => {
  test('vue — contém import de @bernoulli/sigmaui', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'listagem de alunos',
      framework: 'vue',
    });
    expect(text).toContain(`\`${PACKAGE_NAME}\``);
    expect(text).toContain(STYLES_IMPORT);
    expect(text).not.toContain('auto-importados');
  });

  test('nuxt — auto-import e nuxt.config.ts', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'listagem de alunos',
      framework: 'nuxt',
    });
    expect(text).toContain('auto-importados');
    expect(text).toContain(`css: ['${STYLES_CSS}']`);
    expect(text).not.toContain(STYLES_IMPORT);
  });

  test('nuxt — Sonner em app.vue ou layouts', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'dashboard',
      framework: 'nuxt',
    });
    expect(text).toContain('app.vue');
  });

  test('vue — Sonner no layout raiz (sem mencionar app.vue)', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'dashboard',
      framework: 'vue',
    });
    expect(text).toContain('layout raiz');
    expect(text).not.toContain('app.vue');
  });

  test('components_hint — aparece quando fornecido', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'tela de busca',
      framework: 'vue',
      components_hint: 'Input, Button',
    });
    expect(text).toContain('Input, Button');
  });

  test('components_hint ausente — sem linha em branco extra ou "undefined"', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'tela simples',
      framework: 'vue',
    });
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('Componentes sugeridos');
  });

  test('hierarquia FormField — inclui FormControl', () => {
    const text = capturePromptText(registerImplementScreenPrompt, {
      screen_description: 'cadastro',
      framework: 'vue',
    });
    expect(text).toContain('FormField > FormItem > FormLabel > FormControl');
    expect(text).toContain('v-bind="componentField"');
  });
});

// ─── create_form ─────────────────────────────────────────────────────────────

describe('create_form', () => {
  test('usa <Form @submit="onSubmit"> de @bernoulli/sigmaui', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro de aluno',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('<Form @submit="onSubmit">');
    expect(text).toContain('@bernoulli/sigmaui');
  });

  test('modo create — actions.resetForm() após submit', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('actions.resetForm()');
    expect(text).not.toContain('initialValues');
  });

  test('modo edit — resetForm e initialValues para dados assíncronos', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'edição de aluno',
      fields: 'nome: text',
      mode: 'edit',
      framework: 'vue',
    });
    expect(text).toContain('initialValues');
    expect(text).toContain('resetForm({ values: dados })');
    expect(text).toContain('resetForm` limpa flags dirty/touched');
  });

  test('modo edit — modo exibido no cabeçalho', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'edição de aluno',
      fields: 'nome: text',
      mode: 'edit',
      framework: 'vue',
    });
    expect(text).toContain('**Modo:** edição');
  });

  test('submit_action — aparece quando fornecido', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
      submit_action: 'POST /api/alunos',
    });
    expect(text).toContain('POST /api/alunos');
  });

  test('submit_action ausente — sem linha "undefined"', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('Ação de submit');
  });

  test('nuxt — auto-import sem linha de import manual', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'nuxt',
    });
    expect(text).toContain('auto-importados');
    expect(text).not.toContain(STYLES_IMPORT);
  });

  // Mapeamento de campos ────────────────────────────────────────────────────

  test('campo select — SigmaSelectTrigger com placeholder e label', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'turma: select',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('SigmaSelectTrigger');
    expect(text).toContain('placeholder=');
    expect(text).toContain('label=');
  });

  test('campo date — InputDatePicker sem FormField wrapper', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nascimento: date',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('InputDatePicker');
    expect(text).toContain('**sem** `<FormField>` wrapper');
  });

  test('campo switch — SigmaSwitch com v-bind="componentField"', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'ativo: switch',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('SigmaSwitch');
    expect(text).toContain('v-bind="componentField"');
  });

  test('campo file — Dropzone com DropzoneEmptyState e DropzoneContent', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'upload',
      fields: 'arquivo: file',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('Dropzone');
    expect(text).toContain('DropzoneEmptyState');
    expect(text).toContain('DropzoneContent');
  });

  test('botão submit com :loading="isSubmitting"', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain(':loading="isSubmitting"');
    expect(text).toContain('type="submit"');
  });

  test('estrutura FormField obrigatória presente', () => {
    const text = capturePromptText(registerCreateFormPrompt, {
      form_description: 'cadastro',
      fields: 'nome: text',
      mode: 'create',
      framework: 'vue',
    });
    expect(text).toContain('<FormField');
    expect(text).toContain('<FormItem>');
    expect(text).toContain('<FormLabel>');
    expect(text).toContain('<FormControl>');
    expect(text).toContain('<FormMessage />');
  });
});

// ─── review_component_usage ──────────────────────────────────────────────────

describe('review_component_usage', () => {
  test('vue — verifica imports de @bernoulli/sigmaui', () => {
    const text = capturePromptText(registerReviewComponentUsagePrompt, {
      code: '<template><Button>Ok</Button></template>',
      framework: 'vue',
    });
    expect(text).toContain(`Imports faltantes de \`${PACKAGE_NAME}\``);
    expect(text).not.toContain('ignorar');
  });

  test('nuxt — ignora imports (auto-import)', () => {
    const text = capturePromptText(registerReviewComponentUsagePrompt, {
      code: '<template><Button>Ok</Button></template>',
      framework: 'nuxt',
    });
    expect(text).toContain('ignorar');
    expect(text).toContain('auto-import');
  });

  test('inclui verificação de padrões vee-validate/zod', () => {
    const text = capturePromptText(registerReviewComponentUsagePrompt, {
      code: '<template></template>',
      framework: 'vue',
    });
    expect(text).toContain('componentField');
    expect(text).toContain('handleSubmit');
    expect(text).toContain('SigmaSelectTrigger');
    expect(text).toContain('DropzoneEmptyState');
  });

  test('código fornecido é incorporado no bloco vue', () => {
    const code = '<template><Button>Test</Button></template>';
    const text = capturePromptText(registerReviewComponentUsagePrompt, {
      code,
      framework: 'vue',
    });
    expect(text).toContain(code);
    expect(text).toContain('```vue');
  });
});

// ─── curate_catalog_entry ─────────────────────────────────────────────────────

describe('curate_catalog_entry', () => {
  const baseArgs = {
    component_name: 'PieChart',
    vue_source: '<script setup lang="ts">\nconst props = defineProps<PieChartProps>()\n</script>',
    current_entry: "const pieChart: ComponentInfo = { name: 'PieChart', category: 'data-display', props: [], example: '' };",
  };

  test('inclui nome do componente no cabeçalho', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('**PieChart**');
  });

  test('inclui entrada atual no bloco typescript', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('```typescript');
    expect(text).toContain("name: 'PieChart'");
  });

  test('inclui source vue no bloco vue', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('```vue');
    expect(text).toContain('defineProps<PieChartProps>');
  });

  test('stories_source opcional — bloco stories aparece quando fornecido', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, {
      ...baseArgs,
      stories_source: "export default { title: 'Data Display/PieChart' }",
    });
    expect(text).toContain('Stories (.stories.ts)');
    expect(text).toContain('Data Display/PieChart');
  });

  test('stories_source ausente — bloco stories não aparece', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).not.toContain('Stories (.stories.ts)');
  });

  test('checklist cobre os 6 pontos de curadoria', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('### 1. Nome');
    expect(text).toContain('### 2. Props');
    expect(text).toContain('### 3. Exemplo');
    expect(text).toContain('### 4. Descrição');
    expect(text).toContain('### 5. `subComponents`');
    expect(text).toContain('### 6. `notes`');
  });

  test('instrução sobre sub-componentes está presente', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('sub-componente');
    expect(text).toContain('componente raiz público');
  });

  test('import de @bernoulli/sigmaui mencionado no exemplo esperado', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('@bernoulli/sigmaui');
    expect(text).toContain('PieChart');
  });

  test('saída esperada indica bloco typescript pronto para colar', () => {
    const text = capturePromptText(registerCurateCatalogEntryPrompt, baseArgs);
    expect(text).toContain('const pieChart: ComponentInfo');
    expect(text).toContain('src/data/catalog.ts');
  });
});
