import { createEmptyCard, fsrs } from 'ts-fsrs';
import {
  complete, cueKey,
  type Cue, type PaoData, type Rating,
} from './types.ts';

const scheduler = fsrs();

export function reviewCard(data: PaoData, cue: Cue, rating: Rating, ms: number, now: Date, responseId?: string): PaoData {
  if (!complete(data.entries[cue.number])) throw new Error('Cette association est incomplète.');
  const key = cueKey(cue);
  const previous = data.cards[key];
  const admissible = !previous || Date.parse(previous.due) <= now.getTime();
  const review = { ...cue, at: now.toISOString(), rating, ms, ...(responseId ? { responseId } : {}) };
  if (!admissible) return { ...data, reviews: [...data.reviews, { ...review, practice: true }] };
  const card = scheduler.next(previous ?? createEmptyCard(now), now, rating).card;
  return {
    ...data,
    cards: {
      ...data.cards,
      [key]: { ...card, due: card.due.toISOString(), last_review: card.last_review?.toISOString() },
    },
    reviews: [...data.reviews, review],
  };
}

export function introduce(data: PaoData, number: string, now: Date): PaoData {
  const entry = data.entries[number];
  if (!complete(entry) || entry.introduced) return data;
  return { ...data, entries: { ...data.entries, [number]: { ...entry, introduced: now.toISOString() } } };
}
