export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description: string;
}

export interface ComponentEvent {
  name: string;
  payload: string;
  description: string;
}

export interface ComponentSlot {
  name: string;
  description: string;
}

export const CATEGORY_VALUES = [
  'inputs', 'data-display', 'feedback', 'layout', 'navigation', 'surfaces', 'primitives',
] as const;

export type ComponentCategory = typeof CATEGORY_VALUES[number];

export interface ComponentInfo {
  name: string;
  category: ComponentCategory;
  description: string;
  whenToUse?: string;
  whenNotToUse?: string;
  subComponents?: string[];
  props: ComponentProp[];
  events?: ComponentEvent[];
  slots?: ComponentSlot[];
  notes?: string[];
  example: string;
}
