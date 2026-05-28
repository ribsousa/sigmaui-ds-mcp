import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse as parseSFC } from '@vue/compiler-sfc';
import { z } from 'zod';
import type { ComponentInfo, ComponentCategory, ComponentProp, ComponentEvent, ComponentSlot } from '../../src/types';
import { readSafe, toPascalCase, resolveComponentName, parseSubComponentsFromIndex } from './utils';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const STORY_CATEGORY_MAP: Record<string, ComponentCategory> = {
  inputs: 'inputs',
  'data display': 'data-display',
  'data-display': 'data-display',
  feedback: 'feedback',
  layout: 'layout',
  navigation: 'navigation',
  surfaces: 'surfaces',
  primitives: 'primitives',
};

const SKIP_PROPS = new Set([
  'class', 'dataTestId', 'ariaLabel', 'ariaDescribedby',
  'ariaExpanded', 'ariaPressed', 'ariaCurrent', 'role',
]);

// ---------------------------------------------------------------------------
// Zod schemas para o default export das stories
// ---------------------------------------------------------------------------

const ArgTypeEntrySchema = z
  .looseObject({
    description: z.string().optional(),
    options: z.array(z.string()).optional(),
    type: z.looseObject({ summary: z.string() }).optional(),
    defaultValue: z.looseObject({ summary: z.string() }).optional(),
    table: z
      .looseObject({
        type: z.looseObject({ summary: z.string() }).optional(),
        defaultValue: z.looseObject({ summary: z.string() }).optional(),
      })
      .optional(),
  });

const StoryMetaSchema = z
  .looseObject({
    title: z.string().optional(),
    parameters: z
      .looseObject({
        docs: z
          .looseObject({
            description: z
              .looseObject({ component: z.string().optional() })
              .optional(),
          })
          .optional(),
      })
      .optional(),
    argTypes: z.record(z.string(), ArgTypeEntrySchema).optional(),
  });

type StoriesMeta = z.infer<typeof StoryMetaSchema>;

// ---------------------------------------------------------------------------
// Stories module loading
// ---------------------------------------------------------------------------

async function loadStoriesModule(storiesPath: string): Promise<Record<string, unknown> | null> {
  try {
    return await import(storiesPath);
  } catch {
    return null;
  }
}

function extractMetaFromModule(mod: Record<string, unknown>): StoriesMeta | null {
  const result = StoryMetaSchema.safeParse(mod.default ?? mod);
  return result.success ? result.data : null;
}

function extractCategoryFromMeta(meta: StoriesMeta): ComponentCategory | null {
  if (!meta.title) return null;
  const key = meta.title.split('/')[0].toLowerCase().trim();
  return STORY_CATEGORY_MAP[key] ?? null;
}

function extractDescriptionFromMeta(meta: StoriesMeta): string {
  const raw = meta.parameters?.docs?.description?.component ?? '';
  return (
    raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .find((l) => !l.startsWith('#') && !l.startsWith('-') && !l.startsWith('*')) ?? ''
  );
}

const STORY_EXPORT_NAMES = ['Default', 'Padrão', 'Primary', 'Basic', 'Básico', 'Example', 'Exemplo'];

function extractExampleFromModule(
  mod: Record<string, unknown>,
  componentName: string,
): string | null {
  for (const storyName of STORY_EXPORT_NAMES) {
    const raw = mod[storyName];
    if (!raw || typeof raw !== 'object') continue;

    const story = raw as Record<string, unknown>;
    const args = (story.args ?? {}) as Record<string, unknown>;
    const render = story.render;

    if (typeof render === 'function') {
      try {
        const result = (render as (a: unknown) => Record<string, unknown>)(args);
        const template = result?.template;
        if (typeof template === 'string' && template.trim()) {
          return buildSFCFromTemplate(template, args);
        }
      } catch { /* render pode falhar com dependências mockadas */ }
    }

    if (Object.keys(args).length > 0) {
      return buildSFCFromArgs(componentName, args);
    }
  }

  return null;
}

function extractArgTypesFromMeta(
  meta: StoriesMeta,
): Record<string, { description: string; type: string; default?: string }> {
  if (!meta.argTypes) return {};
  return Object.fromEntries(
    Object.entries(meta.argTypes).map(([name, entry]) => [
      name,
      {
        description: entry.description ?? '',
        type: entry.table?.type?.summary ?? entry.type?.summary ?? '',
        default: entry.table?.defaultValue?.summary ?? entry.defaultValue?.summary,
      },
    ]),
  );
}

// ---------------------------------------------------------------------------
// SFC builders
// ---------------------------------------------------------------------------

function normalizeTemplateIndent(template: string): string {
  const lines = template.split('\n');
  const nonEmpty = lines.filter((l) => l.trim());
  if (!nonEmpty.length) return template;
  const minIndent = Math.min(...nonEmpty.map((l) => l.match(/^(\s*)/)?.[1].length ?? 0));
  return lines
    .map((l) => l.replace(/\t/g, '  ').slice(minIndent))
    .join('\n')
    .trim();
}

function buildSFCFromTemplate(template: string, args: Record<string, unknown>): string {
  const normalized = normalizeTemplateIndent(template);
  const hasArgs = Object.keys(args).length > 0;

  const scriptLines = ['<script setup lang="ts">'];
  if (hasArgs) {
    const argsJson = JSON.stringify(args, null, 2)
      .split('\n')
      .map((l, i) => (i === 0 ? l : `  ${l}`))
      .join('\n');
    scriptLines.push('', `const args = ${argsJson}`);
  }
  scriptLines.push('</script>');

  return [
    ...scriptLines,
    '',
    '<template>',
    ...normalized.split('\n').map((l) => `  ${l}`),
    '</template>',
  ].join('\n');
}

function buildSFCFromArgs(componentName: string, args: Record<string, unknown>): string {
  const bindings = Object.entries(args)
    .filter(([, val]) => val !== null && val !== undefined)
    .map(([key, val]) => {
      if (typeof val === 'string') return `${key}="${val}"`;
      if (typeof val === 'boolean') return val ? `:${key}="true"` : `:${key}="false"`;
      const json = JSON.stringify(val);
      return json ? `:${key}="${json.replace(/"/g, "'")}"` : null;
    })
    .filter(Boolean)
    .join(' ');

  return [
    '<script setup lang="ts">',
    '</script>',
    '',
    '<template>',
    `  <${componentName} ${bindings} />`,
    '</template>',
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Vue/stories text parsers (regex fallbacks)
// ---------------------------------------------------------------------------

function extractDescriptionFromVue(vue: string): string {
  const scriptMatch = vue.match(/<script[^>]*setup[^>]*>([\s\S]*?)<\/script>/);
  const scope = scriptMatch?.[1] ?? vue;
  const jsdocMatch = scope.match(/\/\*\*([\s\S]*?)\*\//);
  if (!jsdocMatch) return '';
  return jsdocMatch[1]
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, '').trim())
    .filter((l) => Boolean(l) && !l.startsWith('@'))
    .join(' ')
    .trim();
}

function parseDescriptionFallback(stories: string): string {
  const m = stories.match(/component\s*:\s*`([\s\S]*?)`/);
  if (!m) return '';
  return (
    m[1]
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .find((l) => !l.startsWith('#') && !l.startsWith('-') && !l.startsWith('*')) ?? ''
  );
}

function parseCategoryFallback(stories: string): ComponentCategory | null {
  const m = stories.match(/title\s*:\s*['"`]([^'"`]+)['"`]/);
  if (!m) return null;
  const key = m[1].split('/')[0].toLowerCase().trim();
  return STORY_CATEGORY_MAP[key] ?? null;
}

function parseArgTypesFallback(
  stories: string,
): Record<string, { description: string; type: string; default?: string }> {
  const result: Record<string, { description: string; type: string; default?: string }> = {};

  const argTypesMatch = stories.match(/argTypes\s*:\s*\{([\s\S]*?)(?=\n  \},?\n(?:  \w|\}))/);
  if (!argTypesMatch) return result;

  const block = argTypesMatch[1];
  const propRe = /^\s{4}(\w+)\s*:\s*\{([\s\S]*?)^\s{4}\}/gm;
  let m: RegExpExecArray | null;

  while ((m = propRe.exec(block)) !== null) {
    const name = m[1];
    const body = m[2];
    const desc = body.match(/description\s*:\s*['"`]([\s\S]*?)['"`]/)?.[1]?.trim() ?? '';
    const type = body.match(/type\s*:\s*\{\s*summary\s*:\s*['"`](.*?)['"`]/)?.[1]?.trim() ?? '';
    const dflt = body.match(/defaultValue\s*:\s*\{\s*summary\s*:\s*['"`](.*?)['"`]/)?.[1]?.trim();
    result[name] = { description: desc, type, default: dflt };
  }

  return result;
}

// ---------------------------------------------------------------------------
// Vue file parsers
// ---------------------------------------------------------------------------

function parsePropsFromVue(vue: string): ComponentProp[] {
  const { descriptor } = parseSFC(vue);
  const script = descriptor.scriptSetup?.content ?? descriptor.script?.content ?? '';
  if (!script) return [];

  const props: ComponentProp[] = [];
  const interfaceMatch = script.match(/interface\s+Props\s*\{([\s\S]*?)\n\}/);
  const inlineMatch = !interfaceMatch ? script.match(/defineProps<\{([\s\S]*?)\}>/) : null;
  const block = interfaceMatch?.[1] ?? inlineMatch?.[1] ?? '';
  if (!block) return props;

  const lineRe = /^\s{2}(\w+)(\??)\:\s*([^\n;]+)/gm;
  let m: RegExpExecArray | null;

  while ((m = lineRe.exec(block)) !== null) {
    const name = m[1];
    if (SKIP_PROPS.has(name)) continue;
    props.push({ name, type: m[3].trim().replace(/;$/, ''), required: m[2] !== '?', description: '' });
  }

  return props;
}

function parseEmitsFromVue(vue: string): ComponentEvent[] {
  const { descriptor } = parseSFC(vue);
  const script = descriptor.scriptSetup?.content ?? descriptor.script?.content ?? '';
  if (!script) return [];

  const events: ComponentEvent[] = [];
  const emitsMatch = script.match(/defineEmits<\{([\s\S]*?)\}>/);
  if (!emitsMatch) return events;

  const re = /\(e\s*:\s*['"`]([^'"`]+)['"`](?:,\s*([^)]+))?\)/g;
  let m: RegExpExecArray | null;

  while ((m = re.exec(emitsMatch[1])) !== null) {
    events.push({
      name: m[1],
      payload: m[2]?.trim().replace(/^\w+:\s*/, '') ?? 'void',
      description: '',
    });
  }

  return events;
}

function parseSlotsFromVue(vue: string): ComponentSlot[] {
  const { descriptor } = parseSFC(vue);
  if (!descriptor.template?.ast) return [];

  const seen = new Set<string>();
  const slots: ComponentSlot[] = [];

  function walk(node: any): void {
    if (node.tag === 'slot') {
      const nameProp = node.props?.find((p: any) => p.type === 6 && p.name === 'name');
      const name = nameProp?.value?.content ?? 'default';
      if (!seen.has(name)) {
        seen.add(name);
        slots.push({ name, description: '' });
      }
    }
    if (node.children) {
      for (const child of node.children) walk(child);
    }
  }

  walk(descriptor.template.ast);
  return slots;
}

function generateExample(name: string, props: ComponentProp[], subs: string[]): string {
  const vmodel = props.find((p) => p.name === 'modelValue') ? ` v-model="modelValue"` : '';

  if (subs.length) {
    const children = subs.slice(0, 3).map((s) => `    <${s} />`).join('\n');
    return [
      `<script setup lang="ts">`,
      `</script>`,
      ``,
      `<template>`,
      `  <${name}${vmodel}>`,
      children,
      `  </${name}>`,
      `</template>`,
    ].join('\n');
  }

  return [
    `<script setup lang="ts">`,
    `</script>`,
    ``,
    `<template>`,
    `  <${name}${vmodel}>Conteúdo</${name}>`,
    `</template>`,
  ].join('\n');
}

// ---------------------------------------------------------------------------
// File finders
// ---------------------------------------------------------------------------

async function findFileByPattern(dir: string, pattern: RegExp): Promise<string | null> {
  try {
    const names = await readdir(dir);
    const found = names.find((n) => pattern.test(n));
    return found ? join(dir, found) : null;
  } catch {
    return null;
  }
}

export async function findMainVueFile(componentPath: string, dirName: string): Promise<string | null> {
  const expectedName = toPascalCase(dirName);
  const exactMatch = join(componentPath, `${expectedName}.vue`);
  if (await Bun.file(exactMatch).exists()) return exactMatch;

  const indexContent = await readSafe(join(componentPath, 'index.ts'));
  const firstExport = indexContent.match(/export\s*\{\s*default\s+as\s+\w+\s*\}\s*from\s*['"](.+?)['"]/);
  if (firstExport) {
    const resolved = join(componentPath, firstExport[1]);
    if (await Bun.file(resolved).exists()) return resolved;
  }

  const indexVue = join(componentPath, 'index.vue');
  if (await Bun.file(indexVue).exists()) return indexVue;

  return findFileByPattern(componentPath, /^[A-Z]\w+\.vue$/);
}

export async function findPrimaryStoriesFile(dir: string): Promise<string | null> {
  let candidates: string[];
  try {
    const names = await readdir(dir);
    candidates = names.filter((n) => /\.stories\.ts$/.test(n)).map((n) => join(dir, n));
  } catch {
    return null;
  }
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  for (const path of candidates.sort()) {
    try {
      const text = await Bun.file(path).text();
      const m = text.match(/title\s*:\s*['"`]([^'"`]+)['"`]/);
      if (m && m[1].split('/').length <= 2) return path;
    } catch { /* ignora */ }
  }

  return candidates[0];
}

// ---------------------------------------------------------------------------
// processComponent — orquestra a extração completa de um componente
// ---------------------------------------------------------------------------

export type ProcessResult = { component: ComponentInfo; vueSrc: string; storiesSrc: string };

export async function processComponent(
  categoryDir: string,
  dirName: string,
  fallbackCategory: ComponentCategory,
): Promise<ProcessResult | null> {
  const componentPath = join(categoryDir, dirName);
  const docDir = join(componentPath, 'doc');

  const [vueFile, storiesFile] = await Promise.all([
    findMainVueFile(componentPath, dirName),
    findPrimaryStoriesFile(docDir),
  ]);

  const [vue, storiesText, index] = await Promise.all([
    vueFile ? readSafe(vueFile) : Promise.resolve(''),
    storiesFile ? readSafe(storiesFile) : Promise.resolve(''),
    readSafe(join(componentPath, 'index.ts')),
  ]);

  if (!vue && !storiesText) return null;

  const mod = storiesFile ? await loadStoriesModule(storiesFile) : null;
  const meta = mod ? extractMetaFromModule(mod) : null;

  const category =
    (meta ? extractCategoryFromMeta(meta) : parseCategoryFallback(storiesText)) ?? fallbackCategory;

  const rawDescription = meta
    ? extractDescriptionFromMeta(meta)
    : parseDescriptionFallback(storiesText);

  const argTypes = meta ? extractArgTypesFromMeta(meta) : parseArgTypesFallback(storiesText);

  const name = resolveComponentName(index, vueFile, dirName);

  const description =
    rawDescription ||
    extractDescriptionFromVue(vue) ||
    `Componente ${name} do SigmaUI DS.`;

  const rawProps = parsePropsFromVue(vue);
  const events = parseEmitsFromVue(vue);
  const slots = parseSlotsFromVue(vue);
  const subComponents = parseSubComponentsFromIndex(index, name);

  const props: ComponentProp[] = rawProps.map((p) => {
    const arg = argTypes[p.name];
    return { ...p, type: arg?.type || p.type, default: arg?.default, description: arg?.description ?? '' };
  });

  if (props.length === 0) {
    for (const [propName, arg] of Object.entries(argTypes)) {
      if (SKIP_PROPS.has(propName)) continue;
      props.push({ name: propName, type: arg.type || 'unknown', required: false, default: arg.default, description: arg.description });
    }
  }

  const example =
    (mod ? extractExampleFromModule(mod, name) : null) ??
    generateExample(name, props, subComponents);

  return {
    component: {
      name,
      category,
      description,
      props,
      events: events.length ? events : undefined,
      slots: slots.length ? slots : undefined,
      subComponents: subComponents.length ? subComponents : undefined,
      example,
    },
    vueSrc: vue,
    storiesSrc: storiesText,
  };
}

export { STORY_CATEGORY_MAP };
