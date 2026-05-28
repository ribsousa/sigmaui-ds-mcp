import { describe, expect, test } from 'bun:test';
import { toPascalCase, truncate, resolveComponentName, parseSubComponentsFromIndex, poolMap } from './utils';

describe('toPascalCase', () => {
  test('converts kebab-case to PascalCase', () => {
    expect(toPascalCase('date-picker')).toBe('DatePicker');
    expect(toPascalCase('sigma-switch')).toBe('SigmaSwitch');
  });

  test('handles single word', () => {
    expect(toPascalCase('button')).toBe('Button');
  });
});


describe('truncate', () => {
  test('returns text unchanged if within limit', () => {
    expect(truncate('hello', 10)).toBe('hello');
  });

  test('truncates and adds marker when exceeding limit', () => {
    const result = truncate('hello world', 5);
    expect(result).toBe('hello\n// ... (truncado)');
  });
});

describe('resolveComponentName', () => {
  test('extracts name from index.ts default export', () => {
    const index = "export { default as DatePicker } from './DatePicker.vue'";
    expect(resolveComponentName(index, null, 'date-picker')).toBe('DatePicker');
  });

  test('falls back to vue filename', () => {
    expect(resolveComponentName('', '/path/to/MyComponent.vue', 'my-component')).toBe('MyComponent');
  });

  test('falls back to PascalCase of dirName', () => {
    expect(resolveComponentName('', null, 'range-date-picker')).toBe('RangeDatePicker');
  });
});

describe('parseSubComponentsFromIndex', () => {
  test('extracts sub-components excluding main', () => {
    const index = `
export { default as Select } from './Select.vue'
export { default as SelectContent } from './SelectContent.vue'
export { default as SelectItem } from './SelectItem.vue'
`;
    expect(parseSubComponentsFromIndex(index, 'Select')).toEqual(['SelectContent', 'SelectItem']);
  });

  test('returns empty array when no sub-components', () => {
    const index = "export { default as Button } from './Button.vue'";
    expect(parseSubComponentsFromIndex(index, 'Button')).toEqual([]);
  });
});

describe('poolMap', () => {
  test('processes all items with concurrency limit', async () => {
    const items = [1, 2, 3, 4, 5];
    const results = await poolMap(items, 2, async (n) => n * 2);
    expect(results).toEqual([2, 4, 6, 8, 10]);
  });

  test('handles empty array', async () => {
    const results = await poolMap([], 3, async (n: number) => n);
    expect(results).toEqual([]);
  });

  test('respects concurrency limit', async () => {
    let concurrent = 0;
    let maxConcurrent = 0;

    await poolMap([1, 2, 3, 4, 5], 2, async () => {
      concurrent++;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await Bun.sleep(10);
      concurrent--;
    });

    expect(maxConcurrent).toBeLessThanOrEqual(2);
  });
});
