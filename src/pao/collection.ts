import { complete, cueKey, fields, type Association, type Field, type PaoData } from './types.ts';

export const normalizeCue = (text: string) => text.trim().normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr').replace(/\s+/g, ' ');

export function duplicates(data: PaoData, number: string, entry: Association, field: Field) {
  const value = normalizeCue(entry[field]);
  if (!value) return [];
  return Object.keys(data.entries).filter((other) =>
    other !== number && normalizeCue(data.entries[other][field]) === value).sort();
}

export function saveEntry(data: PaoData, number: string, stated: Association): PaoData {
  const old = data.entries[number];
  const entry: Association = {
    person: stated.person.trim(), action: stated.action.trim(), object: stated.object.trim(),
    note: stated.note.trim(), ...(old?.introduced ? { introduced: old.introduced } : {}),
  };
  const changed = fields.filter((field) => old && old[field].trim() !== entry[field]);
  const cards = { ...data.cards };
  for (const field of changed) {
    for (const direction of ['forward', 'reverse'] as const) {
      delete cards[cueKey({ number, field, direction })];
    }
  }
  const affectsCue = (cue: { number: string; field: Field }) => cue.number === number && changed.includes(cue.field);
  return {
    ...data, cards, entries: { ...data.entries, [number]: entry },
    reviews: data.reviews.map((review) => affectsCue(review) ? { ...review, obsolete: true } : review),
    // Preserve scores and dates, while invalidating evidence about the edited element.
    attempts: data.attempts.map((attempt) => ({
      ...attempt, cues: attempt.cues.filter((cue) => !affectsCue(cue)),
    })),
  };
}

export type Mastery = 'empty' | 'created' | 'memorized' | 'automatic' | 'operational';
export const masteryLabels: Record<Mastery, string> = {
  empty: 'À compléter', created: 'Créée', memorized: 'Mémorisée',
  automatic: 'Automatisée', operational: 'Opérationnelle',
};

export function mastery(data: PaoData, number: string): Mastery {
  if (!complete(data.entries[number])) return 'empty';
  const recent = fields.map((field) => data.reviews.filter((r) =>
    !r.obsolete && r.number === number && r.field === field && r.direction === 'forward').slice(-2));
  if (!recent.every((reviews) => reviews.length === 2 && reviews.every((review) => review.rating >= 3))) return 'created';
  if (!recent.every((reviews) => reviews.every((review) => review.ms <= data.preferences.fastSeconds * 1000))) return 'memorized';
  const applied = fields.every((field) => data.attempts.some((attempt) =>
    attempt.correct && (attempt.mode === 'encode' || attempt.mode === 'decode' || attempt.mode === 'sequence') &&
    attempt.cues.some((cue) => cue.number === number && cue.field === field)));
  return applied ? 'operational' : 'automatic';
}
