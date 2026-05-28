import { describe, test, expect } from 'bun:test';
import { toPascalCase, resolveComponentName, truncate, poolMap, parseSubComponentsFromIndex } from './lib/utils';
import { hashContent } from './lib/hashes';

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('toPascalCase', () => {
  test('single word', () => {
    expect(toPascalCase('button')).toBe('Button');
  });

  test('hyphenated', () => {
    expect(toPascalCase('data-table')).toBe('DataTable');
  });

  test('multiple hyphens', () => {
    expect(toPascalCase('sigma-select-item')).toBe('SigmaSelectItem');
  });
});


describe('resolveComponentName', () => {
  test('uses first export from index.ts', () => {
    const index = `export { default as SigmaSelect } from './Select.vue';\nexport { default as SigmaSelectItem } from './SelectItem.vue';`;
    expect(resolveComponentName(index, '/path/Select.vue', 'sigma-select')).toBe('SigmaSelect');
  });

  test('falls back to vue filename when no export', () => {
    expect(resolveComponentName('', '/path/Card.vue', 'card')).toBe('Card');
  });

  test('falls back to PascalCase of dirName when index.vue', () => {
    expect(resolveComponentName('', '/path/index.vue', 'range-date-picker')).toBe('RangeDatePicker');
  });

  test('falls back to PascalCase of dirName when no vueFile', () => {
    expect(resolveComponentName('', null, 'hover-card')).toBe('HoverCard');
  });
});

describe('truncate', () => {
  test('short text unchanged', () => {
    expect(truncate('hello', 100)).toBe('hello');
  });

  test('long text truncated with marker', () => {
    const text = 'a'.repeat(200);
    const result = truncate(text, 50);
    expect(result.length).toBeLessThan(200);
    expect(result).toContain('// ... (truncado)');
    expect(result.startsWith('a'.repeat(50))).toBe(true);
  });

  test('exact length unchanged', () => {
    const text = 'x'.repeat(100);
    expect(truncate(text, 100)).toBe(text);
  });
});

describe('poolMap', () => {
  test('processes all items', async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await poolMap(items, 2, async (n) => n * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  test('maintains order', async () => {
    const items = [50, 10, 30, 20, 40];
    const results = await poolMap(items, 3, async (n) => {
      await Bun.sleep(n);
      return n;
    });
    expect(results).toEqual([50, 10, 30, 20, 40]);
  });

  test('respects concurrency limit', async () => {
    let active = 0;
    let maxActive = 0;

    const items = Array.from({ length: 10 }, (_, i) => i);
    await poolMap(items, 3, async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Bun.sleep(10);
      active--;
    });

    expect(maxActive).toBeLessThanOrEqual(3);
  });

  test('empty array returns empty', async () => {
    const results = await poolMap([], 5, async (n: number) => n);
    expect(results).toEqual([]);
  });
});

describe('parseSubComponentsFromIndex', () => {
  test('extracts sub-components excluding main', () => {
    const index = `export { default as Card } from './Card.vue';
export { default as CardHeader } from './CardHeader.vue';
export { default as CardContent } from './CardContent.vue';
export { default as CardFooter } from './CardFooter.vue';`;

    expect(parseSubComponentsFromIndex(index, 'Card')).toEqual([
      'CardHeader', 'CardContent', 'CardFooter',
    ]);
  });

  test('returns empty when only main component', () => {
    const index = `export { default as Button } from './Button.vue';`;
    expect(parseSubComponentsFromIndex(index, 'Button')).toEqual([]);
  });

  test('ignores non-default exports', () => {
    const index = `export { default as Alert } from './Alert.vue';
export { alertVariants } from './variants';
export type { AlertVariants } from './variants';`;

    expect(parseSubComponentsFromIndex(index, 'Alert')).toEqual([]);
  });
});


describe('hashContent', () => {
  test('same input produces same hash', () => {
    const a = hashContent('hello', 'world');
    const b = hashContent('hello', 'world');
    expect(a).toBe(b);
  });

  test('different input produces different hash', () => {
    const a = hashContent('hello', 'world');
    const b = hashContent('hello', 'world!');
    expect(a).not.toBe(b);
  });

  test('returns hex string of 64 chars (sha256)', () => {
    const hash = hashContent('test');
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });
});
