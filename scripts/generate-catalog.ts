#!/usr/bin/env bun
/**
 * Gera entradas do catálogo lendo os componentes do pd-sigmaui-ds.
 *
 * Uso: bun run catalog:generate
 *
 * O plugin que mocka .vue/.css é registrado via --preload (ver package.json).
 */

import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { ComponentInfo, ComponentCategory } from '../src/types';
import { CATEGORY_VALUES } from '../src/types';
import { readSafe, resolveComponentName } from './lib/utils';
import { loadHashes, saveHashes, hashContent, type HashesMap } from './lib/hashes';
import { processComponent, findMainVueFile, STORY_CATEGORY_MAP } from './lib/extractors';
import { getExistingNames, incorporateToCatalog } from './lib/serialize';
import { curateAll } from './lib/curate';

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------

const SIGMAUI_DS_PATH = Bun.env.SIGMAUI_DS_PATH
  ?? new URL('../../pd-sigmaui-ds', import.meta.url).pathname;
const SIGMAUI_SRC = `${SIGMAUI_DS_PATH}/src/components`;

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('🔍 Lendo componentes de', SIGMAUI_SRC);

  const existing = await getExistingNames();
  const hashes = await loadHashes();
  console.log(`📋 ${existing.size} componentes já no catalog.json (serão verificados por hash)\n`);

  type PendingCuration = { raw: ComponentInfo; vueSrc: string; storiesSrc: string };

  const pending: PendingCuration[] = [];
  const skipped: string[] = [];
  const changed: string[] = [];
  const failed: string[] = [];
  const newHashes: HashesMap = { ...hashes };

  // Scan dos diretórios de categoria + _ui/
  const scanDirs: { catPath: string; fallbackCategory: ComponentCategory }[] = [];

  for (const category of CATEGORY_VALUES) {
    scanDirs.push({ catPath: join(SIGMAUI_SRC, category), fallbackCategory: category });
  }

  const uiRoot = join(SIGMAUI_SRC, '_ui');
  try {
    const uiSubDirs = await readdir(uiRoot);
    for (const sub of uiSubDirs) {
      if (sub.endsWith('.ts')) continue;
      const mapped = STORY_CATEGORY_MAP[sub] ?? (sub as ComponentCategory);
      scanDirs.push({ catPath: join(uiRoot, sub), fallbackCategory: mapped });
    }
  } catch { /* _ui/ não existe */ }

  const allSubComponents = new Set<string>();
  const processedNames = new Set<string>();

  for (const { catPath, fallbackCategory } of scanDirs) {
    let dirNames: string[];
    try {
      dirNames = await readdir(catPath);
    } catch {
      continue;
    }

    for (const dirName of dirNames) {
      if (dirName.startsWith('_') || dirName === 'examples' || dirName.endsWith('.ts')) continue;

      try {
        const componentPath = join(catPath, dirName);

        // Leitura leve para hash
        const vueFile = await findMainVueFile(componentPath, dirName);
        const vueSrc = vueFile ? await readSafe(vueFile) : '';
        const indexSrc = await readSafe(join(componentPath, 'index.ts'));

        if (!vueSrc && !indexSrc) continue;

        // Ignora diretórios que são apenas barrels de presets (sem componente próprio)
        if (!vueSrc && !indexSrc.includes('export { default as')) continue;

        const componentName = resolveComponentName(indexSrc, vueFile, dirName);

        // Ignora se já processado nesta execução (ex: mesmo componente em dois diretórios)
        if (processedNames.has(componentName)) continue;
        processedNames.add(componentName);

        const currentHash = hashContent(vueSrc, indexSrc);
        newHashes[componentName] = currentHash;

        // Skip se já existe e hash não mudou
        if (existing.has(componentName) && hashes[componentName] === currentHash) {
          skipped.push(componentName);
          continue;
        }

        // Processamento completo
        const result = await processComponent(catPath, dirName, fallbackCategory);
        if (!result) continue;

        const { component: raw, vueSrc: fullVueSrc, storiesSrc } = result;

        // Corrige hash se nome canônico diferir
        if (raw.name !== componentName) {
          delete newHashes[componentName];
          newHashes[raw.name] = currentHash;
        }

        if (raw.subComponents?.length) {
          for (const sub of raw.subComponents) allSubComponents.add(sub);
        }

        if (existing.has(raw.name)) {
          changed.push(raw.name);
          console.log(`  🔄 ${raw.name} (${raw.category}) — source alterado`);
        } else {
          console.log(`  📄 ${raw.name} (${raw.category})`);
        }

        pending.push({ raw, vueSrc: fullVueSrc, storiesSrc });
      } catch (err) {
        failed.push(dirName);
        console.warn(`  ⚠️  ${dirName}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
  const filteredPending = pending.filter(({ raw }) => {
    if (allSubComponents.has(raw.name)) {
      console.log(`  🔗 ${raw.name} é sub-componente — ignorado como entrada raiz`);
      return false;
    }
    return true;
  });
  const newComponents = await curateAll(filteredPending);
  console.log(`\n📊 Resultado:`);
  console.log(`  Sem alteração: ${skipped.length}`);
  if (changed.length) console.log(`  Alterados   : ${changed.length} (${changed.join(', ')})`);
  console.log(`  Novos       : ${newComponents.length - changed.length}`);
  if (failed.length) console.log(`  Falhas      : ${failed.join(', ')}`);

  if (!newComponents.length) {
    await saveHashes(newHashes);
    console.log('\n✨ Nenhum componente novo ou alterado. catalog.json está atualizado.');
    return;
  }

  const seen = new Set<string>();
  const unique = newComponents.filter((c) => {
    if (seen.has(c.name)) {
      console.log(`  ⚠️  Duplicata ignorada: ${c.name}`);
      return false;
    }
    seen.add(c.name);
    return true;
  });

  await incorporateToCatalog(unique);
  await saveHashes(newHashes);
  console.log(`\n✅ ${unique.length} componente(s) incorporado(s) ao catalog.json.`);
}

main().catch((err) => {
  console.error('Erro:', err);
  process.exit(1);
});
