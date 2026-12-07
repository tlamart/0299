import bank from './suggestions.fr.json';
import type { Field } from './types.ts';

export type Suggestion = Record<Field, string> & {
  category: string; kind: 'major' | 'intuitive'; pronunciation?: string;
};
export const sounds = ['s, z', 't, d', 'n, gn', 'm', 'r', 'l', 'ch, j, g doux', 'k, q, g dur', 'f, v', 'p, b'];
export const suggestions = bank as Record<string, Suggestion[]>;
export const categories = [...new Set(Object.values(suggestions).flat().map(({ category }) => category))]
  .sort((left, right) => left.localeCompare(right, 'fr'));
