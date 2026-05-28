import { describe, expect, test, mock } from 'bun:test';
import { MockLanguageModelV3 } from 'ai/test';
import type { ComponentInfo } from '../../src/types';

// Mock the google provider to return our mock model
const mockModel = new MockLanguageModelV3({
  doGenerate: async ({ prompt }) => {
    // Extract component name from prompt (can be string or messages array)
    let text = '';
    if (typeof prompt === 'string') {
      text = prompt;
    } else if (Array.isArray(prompt)) {
      text = prompt.map((p: any) => {
        if (typeof p.content === 'string') return p.content;
        if (Array.isArray(p.content)) return p.content.map((c: any) => c.text ?? '').join('');
        return '';
      }).join('');
    }

    const nameMatch = text.match(/Component:\s*(\w+)/);
    const name = nameMatch?.[1] ?? 'Unknown';

    const curated = {
      name,
      category: 'inputs',
      description: `Componente ${name} para interfaces interativas.`,
      whenToUse: `Use para ações com ${name}.`,
      whenNotToUse: `Não use para exibição estática.`,
      props: [{ name: 'variant', type: 'string', required: false, description: 'Estilo visual.' }],
      events: null,
      slots: null,
      notes: ['Nota importante sobre o componente.'],
      subComponents: null,
      example: `<script setup lang="ts">\nimport { ${name} } from '@bernoulli/sigmaui';\n</script>\n\n<template>\n  <${name} />\n</template>`,
    };

    return {
      content: [{ type: 'text' as const, text: JSON.stringify(curated) }],
      finishReason: { unified: 'stop' as const, raw: undefined },
      usage: { inputTokens: { total: 100 }, outputTokens: { total: 200 } },
      warnings: [],
    };
  },
});

// Mock the google import
mock.module('@ai-sdk/google', () => ({
  google: () => mockModel,
}));

// Import after mocking
const { curateWithAI, curateAll } = await import('./curate');

describe('curateWithAI', () => {
  const rawComponent: ComponentInfo = {
    name: 'TestButton',
    category: 'inputs',
    description: 'Componente TestButton do SigmaUI DS.',
    props: [{ name: 'variant', type: 'unknown', required: false, description: '' }],
    example: '<TestButton />',
  };

  test('returns curated component with whenToUse', async () => {
    const result = await curateWithAI(rawComponent, '<script setup></script>', '');
    expect(result.whenToUse).toBeDefined();
    expect(result.whenToUse!.length).toBeGreaterThan(0);
  });

  test('returns curated component with whenNotToUse', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.whenNotToUse).toBeDefined();
  });

  test('replaces unknown prop types', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.props[0].type).not.toBe('unknown');
  });

  test('generates description in pt-BR', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.description).toContain('Componente');
  });

  test('generates example with import from @bernoulli/sigmaui', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.example).toContain('@bernoulli/sigmaui');
  });

  test('preserves component name and category', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.name).toBe('TestButton');
    expect(result.category).toBe('inputs');
  });

  test('clamps description to 500 chars', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.description.length).toBeLessThanOrEqual(500);
  });

  test('converts null fields to undefined', async () => {
    const result = await curateWithAI(rawComponent, '', '');
    expect(result.events).toBeUndefined();
    expect(result.slots).toBeUndefined();
    expect(result.subComponents).toBeUndefined();
  });
});

describe('curateAll', () => {
  test('returns raw components when SKIP_CURATE=true', async () => {
    const original = Bun.env.SKIP_CURATE;
    Bun.env.SKIP_CURATE = 'true';

    const pending = [{
      raw: { name: 'A', category: 'inputs' as const, description: 'x', props: [], example: '' },
      vueSrc: '',
      storiesSrc: '',
    }];

    const results = await curateAll(pending);
    expect(results[0].name).toBe('A');
    expect(results[0].description).toBe('x');

    Bun.env.SKIP_CURATE = original;
  });

  test('returns empty array for empty input', async () => {
    const results = await curateAll([]);
    expect(results).toEqual([]);
  });

  test('curates multiple components in parallel', async () => {
    const original = Bun.env.SKIP_CURATE;
    Bun.env.SKIP_CURATE = undefined;

    const pending = [
      { raw: { name: 'CompA', category: 'inputs' as const, description: '', props: [], example: '' }, vueSrc: '', storiesSrc: '' },
      { raw: { name: 'CompB', category: 'feedback' as const, description: '', props: [], example: '' }, vueSrc: '', storiesSrc: '' },
    ];

    const results = await curateAll(pending);
    expect(results).toHaveLength(2);
    expect(results[0].whenToUse).toBeDefined();
    expect(results[1].whenToUse).toBeDefined();

    Bun.env.SKIP_CURATE = original;
  });
});
