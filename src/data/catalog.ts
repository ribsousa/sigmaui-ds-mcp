import type { ComponentInfo, ComponentCategory } from '@/types';
import data from './catalog.json';

export const PACKAGE_NAME = '@bernoulli/sigmaui';
export const STYLES_CSS = '@bernoulli/sigmaui/styles.css';
export const STYLES_IMPORT = `import '${STYLES_CSS}'`;

export const VARIANTS_REACTIVE = [
  'primary', 'secondary', 'tertiary', 'destructive', 'success', 'attention',
  'outline', 'outline-primary', 'destructive-outline', 'success-outline', 'attention-outline',
  'ghost', 'ghost-primary', 'ghost-primary-border', 'ghost-default-border',
  'ghost-destructive-outline', 'ghost-success-outline', 'ghost-attention-outline',
  'filled', 'filled-primary-border', 'filled-default-border', 'link', 'default-clickable',
] as const;

export const VARIANTS_MATERIA = [
  'mat-bio', 'mat-cie', 'mat-ing', 'mat-art', 'mat-qui', 'mat-por',
  'mat-fis', 'mat-soc', 'mat-his', 'mat-geo', 'mat-out',
] as const;

export const VARIANTS_ATIVIDADE = [
  'avaliativo', 'exercicio', 'treinamento-2', 'utils-one',
] as const;

export const VARIANTS = [...VARIANTS_REACTIVE, ...VARIANTS_MATERIA, ...VARIANTS_ATIVIDADE] as const;

export const SIZES = ['xs', 'sm', 'default', 'lg'] as const;

export const catalog: ComponentInfo[] = data as ComponentInfo[];

export const catalogByName = new Map<string, ComponentInfo>(
  catalog.map((c) => [c.name.toLowerCase(), c]),
);

export const catalogByCategory = catalog.reduce<Record<ComponentCategory, ComponentInfo[]>>(
  (acc, c) => { (acc[c.category] ??= []).push(c); return acc; },
  {} as Record<ComponentCategory, ComponentInfo[]>,
);
