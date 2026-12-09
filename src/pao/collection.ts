import { fillSceneDependencies } from './scenes.ts';
import { complete, cueKey, fields, type Association, type Field, type PaoData } from './types.ts';

export const normalizeCue = (text: string) => text.trim().normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ');

export function duplicates(data: PaoData, number: string, entry: Association, field: Field) {
  const value = normalizeCue(entry[field]);
  if (!value) return [];
  return Object.keys(data.entries).filter((other) =>
    other !== number && normalizeCue(data.entries[other][field]) === value).sort();
}

export function saveEntry(data: PaoData, number: string, stated: Association, now = new Date()): PaoData {
  const old = data.entries[number];
  const entry: Association = {
    person: stated.person.trim(), action: stated.action.trim(), object: stated.object.trim(),
    note: stated.note.trim(), ...(old?.introduced ? { introduced: old.introduced } : {}),
  };
  if (old?.completedAt !== undefined) entry.completedAt = old.completedAt;
  // A pre-Daily entry has no trustworthy creation date, even if it is edited twice.
  else if (complete(old)) entry.completedAt = null;
  else if (complete(entry)) entry.completedAt = now.toISOString();
  const changed = fields.filter((field) => old && old[field].trim() !== entry[field]);
  const cards = { ...data.cards };
  for (const field of changed) {
    for (const direction of ['forward', 'reverse'] as const) {
      delete cards[cueKey({ number, field, direction })];
    }
  }
  const affectsCue = (cue: { number: string; field: Field }) => cue.number === number && changed.includes(cue.field);
  return fillSceneDependencies({
    ...data, cards, entries: { ...data.entries, [number]: entry },
    reviews: data.reviews.map((review) => affectsCue(review) ? { ...review, obsolete: true } : review),
    // Preserve scores and dates, while invalidating evidence about the edited element.
    attempts: data.attempts.map((attempt) => ({
      ...attempt, cues: attempt.cues.filter((cue) => !affectsCue(cue)),
    })),
  }, number);
}

export type Mastery = 'empty' | 'created' | 'learning' | 'memorized' | 'automatic' | 'operational';
export const masteryLabels: Record<Mastery, string> = {
  empty: 'À compléter', created: 'Créée', learning: 'En apprentissage', memorized: 'Mémorisée',
  automatic: 'Automatisée', operational: 'Opérationnelle',
};
export const masteryMarks: Record<Mastery, string> = {
  empty: '–', created: '○', learning: '◔', memorized: '●', automatic: '✓', operational: '★',
};

export function fieldMastery(data: PaoData, number: string, field: Field): Mastery {
  if (!complete(data.entries[number])) return 'empty';
  const recent = data.reviews.filter((r) =>
    !r.obsolete && !r.practice && r.number === number && r.field === field && r.direction === 'forward');
  const current = recent.at(-1);
  if (!current) return 'created';
  const previous = recent.findLast((review) => Date.parse(current.at) - Date.parse(review.at) >= 20 * 3_600_000);
  if (!previous || current.rating < 2 || previous.rating < 2) return 'learning';
  if ([current, previous].some((review) => review.rating < 3 || review.ms > data.preferences.fastSeconds * 1000)) return 'memorized';
  const applied = data.attempts.some((attempt) => attempt.correct && ['encode', 'decode', 'sequence'].includes(attempt.mode) &&
    attempt.cues.some((cue) => cue.number === number && cue.field === field));
  return applied ? 'operational' : 'automatic';
}

export function mastery(data: PaoData, number: string): Mastery {
  if (!complete(data.entries[number])) return 'empty';
  const states = fields.map((field) => fieldMastery(data, number, field));
  if (states.includes('created')) return states.every((state) => state === 'created') &&
    !data.reviews.some((review) => review.number === number && !review.obsolete) &&
    !data.attempts.some((attempt) => attempt.cues.some((cue) => cue.number === number)) ? 'created' : 'learning';
  return states.includes('learning') ? 'learning' : states.includes('memorized') ? 'memorized'
    : states.includes('automatic') ? 'automatic' : 'operational';
}
