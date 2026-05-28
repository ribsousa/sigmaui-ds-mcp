import { describe, expect, test } from 'bun:test';
import { formatSfcExample } from './serialize';

describe('formatSfcExample (Prettier)', () => {
  test('formats inline SFC into multiline', async () => {
    const input = '<script setup lang="ts">import { ref } from "vue";const x = ref(0);</script><template><div>Hello</div></template>';
    const result = await formatSfcExample(input);
    expect(result).toContain('<script setup lang="ts">');
    expect(result).toContain('\n');
    expect(result.split('\n').length).toBeGreaterThanOrEqual(5);
  });

  test('applies singleAttributePerLine for 2+ attrs', async () => {
    const input = '<script setup lang="ts">\n</script>\n\n<template>\n  <Input v-model="val" label="Nome" placeholder="Digite" :disabled="loading" />\n</template>';
    const result = await formatSfcExample(input);
    expect(result).toContain('v-model="val"');
    // Each attr on its own line
    expect(result).toMatch(/\n\s+label="Nome"/);
    expect(result).toMatch(/\n\s+placeholder="Digite"/);
  });

  test('indents template content', async () => {
    const input = '<script setup lang="ts">\n</script>\n\n<template>\n<Button>OK</Button>\n</template>';
    const result = await formatSfcExample(input);
    expect(result).toMatch(/^\s{2}<Button/m);
  });

  test('normalizes attrs glued to tag name before formatting', async () => {
    const input = '<script setup lang="ts">\n</script>\n\n<template>\n  <Pagination:total="100" :page="1" />\n</template>';
    const result = await formatSfcExample(input);
    expect(result).toContain('<Pagination');
    expect(result).not.toContain('<Pagination:');
  });

  test('returns original code if Prettier fails', async () => {
    const malformed = '<<<not valid at all>>>';
    const result = await formatSfcExample(malformed);
    expect(result).toBe(malformed);
  });

  test('uses single quotes in script', async () => {
    const input = '<script setup lang="ts">\nimport { ref } from "vue";\n</script>\n\n<template>\n  <div />\n</template>';
    const result = await formatSfcExample(input);
    expect(result).toContain("from 'vue'");
  });

  test('adds semicolons', async () => {
    const input = '<script setup lang="ts">\nconst x = 1\n</script>\n\n<template>\n  <div />\n</template>';
    const result = await formatSfcExample(input);
    expect(result).toContain('const x = 1;');
  });

  test('separates adjacent components', async () => {
    const input = '<script setup lang="ts">\n</script>\n\n<template>\n  <div><Button>A</Button><Button>B</Button></div>\n</template>';
    const result = await formatSfcExample(input);
    // Prettier will put each on its own line
    const buttonLines = result.split('\n').filter((l) => l.includes('<Button'));
    expect(buttonLines.length).toBeGreaterThanOrEqual(2);
  });
});
