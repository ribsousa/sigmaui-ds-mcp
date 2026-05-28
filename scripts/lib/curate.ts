import { generateText, Output, NoObjectGeneratedError } from 'ai';
import type { LanguageModel } from 'ai';
import { google } from '@ai-sdk/google';
import { anthropic } from '@ai-sdk/anthropic';
import { openai } from '@ai-sdk/openai';
import { z } from 'zod';
import type { ComponentInfo } from '../../src/types';
import { truncate, poolMap } from './utils';

const MAX_RETRIES = 3;
export const MAX_CONCURRENCY = 5;
const RETRY_BASE_DELAY_MS = 2_000;
const MAX_SOURCE_CHARS = 5_000;

const CURATE_PROVIDER = Bun.env.CURATE_PROVIDER ?? 'google';
const CURATE_MODEL = Bun.env.CURATE_MODEL ?? 'gemini-2.5-flash';

// Schema com .nullable() — compatível com todos os providers (Google, OpenAI, Anthropic).
// OpenAI strictJsonSchema não suporta .optional(), apenas .nullable().
// Truncamento é aplicado no pós-processamento (clampOutput).
const ComponentInfoSchema = z.object({
  name: z.string(),
  category: z.enum(['inputs', 'data-display', 'feedback', 'layout', 'navigation', 'surfaces', 'primitives']),
  description: z.string(),
  whenToUse: z.string().nullable(),
  whenNotToUse: z.string().nullable(),
  subComponents: z.array(z.string()).nullable(),
  props: z.array(z.object({
    name: z.string(),
    type: z.string(),
    required: z.boolean(),
    default: z.string().nullable(),
    description: z.string(),
  })),
  events: z.array(z.object({
    name: z.string(),
    payload: z.string().default('void'),
    description: z.string(),
  })).nullable(),
  slots: z.array(z.object({
    name: z.string(),
    description: z.string(),
  })).nullable(),
  notes: z.array(z.string()).max(3).nullable(),
  example: z.string(),
});

/** Trunca campos e converte null → undefined para compatibilidade com ComponentInfo. */
function clampOutput(output: z.infer<typeof ComponentInfoSchema>): ComponentInfo {
  const clamp = (s: string | null | undefined, max: number) => {
    if (!s) return undefined;
    return s.length > max ? s.slice(0, max) : s;
  };
  return {
    name: output.name,
    category: output.category,
    description: clamp(output.description, 500)!,
    whenToUse: clamp(output.whenToUse, 150),
    whenNotToUse: clamp(output.whenNotToUse, 150),
    subComponents: output.subComponents ?? undefined,
    props: output.props.map((p) => ({
      name: p.name,
      type: p.type,
      required: p.required,
      default: p.default ?? undefined,
      description: clamp(p.description, 150)!,
    })),
    events: output.events?.map((e) => ({ ...e, description: clamp(e.description, 150)! })) ?? undefined,
    slots: output.slots?.map((s) => ({ ...s, description: clamp(s.description, 150)! })) ?? undefined,
    notes: output.notes?.slice(0, 3).map((n) => clamp(n, 200)!) ?? undefined,
    example: output.example,
  };
}

function resolveModel(): LanguageModel {
  switch (CURATE_PROVIDER) {
    case 'google': return google(CURATE_MODEL);
    case 'anthropic': return anthropic(CURATE_MODEL);
    case 'openai': return openai(CURATE_MODEL);
    default: throw new Error(`Provider "${CURATE_PROVIDER}" não suportado. Use: google, anthropic, openai.`);
  }
}

export async function curateWithAI(
  raw: ComponentInfo,
  vueSrc: string,
  storiesSrc: string,
): Promise<ComponentInfo> {
  const prompt = `You are an expert curator of Vue 3 component catalogs.
Correct and enrich the auto-generated ComponentInfo entry below.
All text output (description, whenToUse, whenNotToUse, notes, prop descriptions) MUST be in Brazilian Portuguese (pt-BR).

Rules:
1. Replace "unknown" types with real TypeScript types from the Vue source.
2. "example": Complete Vue 3 SFC. Include import { ${raw.name} } from '@bernoulli/sigmaui'. Show the most representative use case.
3. "description": 1-2 objective sentences in pt-BR. No generic phrases.
4. "subComponents": Only public exports from index.ts.
5. "notes": Max 3 items about non-obvious constraints. In pt-BR.
6. Keep "name" and "category" unchanged.
7. "whenToUse": REQUIRED. pt-BR, max 12 words. Start with "Use para" or "Ideal para".
8. "whenNotToUse": REQUIRED. pt-BR, max 12 words. Start with "Não use" or "Evite".
9. "props": Only relevant public props (omit ariaLabel, dataTestId, class, role). Description in pt-BR.

Be concise.

Component: ${raw.name}

Generated entry:
${JSON.stringify(raw, null, 2)}

Vue source:
${truncate(vueSrc, MAX_SOURCE_CHARS) || '(not available)'}

${storiesSrc ? `Stories:\n${truncate(storiesSrc, MAX_SOURCE_CHARS)}` : ''}`;

  const model = resolveModel();

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { output } = await generateText({
        model,
        output: Output.object({ schema: ComponentInfoSchema }),
        prompt,
        temperature: 0,
        maxOutputTokens: 8192,
      });

      if (!output) throw new Error('output nulo');
      return clampOutput(output);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);

      // Se o modelo gerou JSON válido mas falhou na validação do schema, tenta parsear manualmente
      if (NoObjectGeneratedError.isInstance(err) && err.text) {
        try {
          const parsed = JSON.parse(err.text);
          const clamped = clampOutput(parsed);
          if (clamped.name && clamped.example) return clamped;
        } catch { /* JSON inválido, segue para retry */ }
      }

      if (attempt < MAX_RETRIES) {
        const delay = attempt * RETRY_BASE_DELAY_MS;
        console.warn(`  ⚠️  ${raw.name} tentativa ${attempt}/${MAX_RETRIES}: ${msg} — retry em ${delay / 1000}s`);
        await Bun.sleep(delay);
      } else {
        console.warn(`\n  ⚠️  Curadoria falhou para ${raw.name} após ${MAX_RETRIES} tentativas: ${msg}`);
        return raw;
      }
    }
  }

  return raw;
}

export async function curateAll(
  pending: { raw: ComponentInfo; vueSrc: string; storiesSrc: string }[],
): Promise<ComponentInfo[]> {
  const skipCurate = Bun.env.SKIP_CURATE === 'true';

  if (skipCurate || !pending.length) {
    if (pending.length) console.log(`\n⏭️  Curadoria ignorada (SKIP_CURATE=true).`);
    return pending.map(({ raw }) => raw);
  }

  console.log(`\n🤖 Curando ${pending.length} componente(s) (max ${MAX_CONCURRENCY} simultâneos)...`);
  return poolMap(pending, MAX_CONCURRENCY, async ({ raw, vueSrc, storiesSrc }) => {
    const curated = await curateWithAI(raw, vueSrc, storiesSrc);
    console.log(`  ✅ ${curated.name}`);
    return curated;
  });
}
