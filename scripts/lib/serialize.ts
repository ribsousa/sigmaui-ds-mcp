import { join } from 'node:path';
import * as prettier from 'prettier';
import type { ComponentInfo } from '../../src/types';

// ---------------------------------------------------------------------------
// Formatação de exemplos SFC via Prettier (Vue parser)
// ---------------------------------------------------------------------------

const PRETTIER_OPTIONS: prettier.Options = {
  parser: 'vue',
  singleAttributePerLine: true,
  printWidth: 100,
  tabWidth: 2,
  semi: true,
  singleQuote: true,
  htmlWhitespaceSensitivity: 'ignore',
  vueIndentScriptAndStyle: false,
};

/**
 * Normaliza output malformado da IA antes de passar ao Prettier.
 * Ex: <Pagination:total="x" → <Pagination :total="x"
 */
function preNormalize(code: string): string {
  let s = code;
  s = s.replace(/<([A-Z][a-zA-Z]*)([a-z][a-zA-Z-]*)=/g, '<$1 $2=');
  s = s.replace(/<([A-Z][a-zA-Z]*)([:@])/g, '<$1 $2');
  return s;
}

export async function formatSfcExample(code: string): Promise<string> {
  try {
    const normalized = preNormalize(code);
    const formatted = await prettier.format(normalized, PRETTIER_OPTIONS);
    return formatted.trim();
  } catch {
    return code;
  }
}

// ---------------------------------------------------------------------------
// Persistência do catalog.json (source of truth)
// ---------------------------------------------------------------------------

const CATALOG_JSON = join(import.meta.dir, '../../src/data/catalog.json');

async function loadExistingComponents(): Promise<ComponentInfo[]> {
  if (await Bun.file(CATALOG_JSON).exists()) {
    return await Bun.file(CATALOG_JSON).json() as ComponentInfo[];
  }
  return [];
}

async function saveCatalogJson(components: ComponentInfo[]): Promise<void> {
  for (const c of components) {
    c.example = await formatSfcExample(c.example);
  }
  await Bun.write(CATALOG_JSON, JSON.stringify(components, null, 2));
}

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

export async function getExistingNames(): Promise<Set<string>> {
  const components = await loadExistingComponents();
  const names = new Set<string>();

  for (const c of components) {
    names.add(c.name);
    if (c.subComponents) {
      for (const sub of c.subComponents) names.add(sub);
    }
  }

  return names;
}

export async function incorporateToCatalog(newComponents: ComponentInfo[]): Promise<void> {
  const existing = await loadExistingComponents();

  // Merge: novos substituem existentes, mas preserva dados curados se o novo não tem
  const merged = new Map<string, ComponentInfo>();
  for (const c of existing) merged.set(c.name, c);
  for (const c of newComponents) {
    const prev = merged.get(c.name);
    if (prev?.whenToUse && !c.whenToUse) {
      merged.set(c.name, { ...c, whenToUse: prev.whenToUse, whenNotToUse: prev.whenNotToUse, notes: prev.notes, description: prev.description });
    } else {
      merged.set(c.name, c);
    }
  }

  await saveCatalogJson(Array.from(merged.values()));
}
