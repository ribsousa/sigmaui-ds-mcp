
export function toPascalCase(s: string): string {
  return s.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}


export function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '\n// ... (truncado)' : text;
}

export async function readSafe(path: string): Promise<string> {
  try {
    return await Bun.file(path).text();
  } catch {
    return '';
  }
}

export async function poolMap<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

export function resolveComponentName(index: string, vueFile: string | null, dirName: string): string {
  const firstExport = index.match(/export\s*\{\s*default\s+as\s+(\w+)\s*\}/);
  if (firstExport) return firstExport[1];
  if (vueFile) {
    const name = vueFile.split('/').pop()!.replace('.vue', '');
    return name === 'index' ? toPascalCase(dirName) : name;
  }
  return toPascalCase(dirName);
}

export function parseSubComponentsFromIndex(index: string, mainName: string): string[] {
  const subs: string[] = [];
  const re = /export\s*\{\s*default\s+as\s+(\w+)\s*\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(index)) !== null) {
    if (m[1] !== mainName) subs.push(m[1]);
  }
  return subs;
}
