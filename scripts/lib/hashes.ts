import { join } from 'node:path';

const HASHES_FILE = join(import.meta.dir, '../../.catalog-hashes.json');

export type HashesMap = Record<string, string>;

export async function loadHashes(): Promise<HashesMap> {
  try {
    return await Bun.file(HASHES_FILE).json() as HashesMap;
  } catch {
    return {};
  }
}

export async function saveHashes(hashes: HashesMap): Promise<void> {
  await Bun.write(HASHES_FILE, JSON.stringify(hashes, null, 2));
}

export function hashContent(...sources: string[]): string {
  const hasher = new Bun.CryptoHasher('sha256');
  for (const src of sources) hasher.update(src);
  return hasher.digest('hex');
}
