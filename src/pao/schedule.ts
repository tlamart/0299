import { createEmptyCard, fsrs } from 'ts-fsrs';
import { normalizeCue } from './collection.ts';
import {
  complete, cueKey, fields, localDay, numbers,
  type Cue, type PaoData, type Rating,
} from './types.ts';

const scheduler = fsrs();
const dayMs = 86_400_000;

export function reviewCard(data: PaoData, cue: Cue, rating: Rating, ms: number, now: Date): PaoData {
  if (!complete(data.entries[cue.number])) throw new Error('Cette association est incomplète.');
  const key = cueKey(cue);
  const card = scheduler.next(data.cards[key] ?? createEmptyCard(now), now, rating).card;
  return {
    ...data,
    cards: {
      ...data.cards,
      [key]: { ...card, due: card.due.toISOString(), last_review: card.last_review?.toISOString() },
    },
    reviews: [...data.reviews, { ...cue, at: now.toISOString(), rating, ms }],
  };
}

export function introduce(data: PaoData, number: string, now: Date): PaoData {
  const entry = data.entries[number];
  if (!complete(entry) || entry.introduced) return data;
  return { ...data, entries: { ...data.entries, [number]: { ...entry, introduced: now.toISOString() } } };
}

function uniqueAnswer(data: PaoData, number: string, field: Cue['field']) {
  return !numbers.some((other) => other !== number && complete(data.entries[other]) &&
    normalizeCue(data.entries[other][field]) === normalizeCue(data.entries[number][field]));
}

export function planSession(data: PaoData, now: Date) {
  const due: Cue[] = [];
  const recent = data.reviews.slice(-30);
  const last = data.reviews.at(-1);
  const elapsed = last ? now.getTime() - Date.parse(last.at) : 0;
  // A return plan lasts until there have been three practice dates since the gap.
  let resume = elapsed >= data.preferences.pauseDays * dayMs;
  const practiceDates: string[] = [];
  for (let index = data.reviews.length - 1; index > 0 && practiceDates.length < 3; index--) {
    const current = data.reviews[index];
    const day = localDay(new Date(current.at));
    if (!practiceDates.includes(day)) practiceDates.push(day);
    if (Date.parse(current.at) - Date.parse(data.reviews[index - 1].at) >= data.preferences.pauseDays * dayMs) {
      resume ||= practiceDates.length < 3;
      break;
    }
  }

  const forwardReviews = new Map<string, number>();
  for (const review of data.reviews) {
    if (review.obsolete || review.direction !== 'forward') continue;
    const key = cueKey(review);
    forwardReviews.set(key, review.rating >= 3 ? (forwardReviews.get(key) ?? 0) + 1 : 0);
  }
  for (const number of numbers) {
    const entry = data.entries[number];
    if (!complete(entry) || !entry.introduced) continue;
    for (const field of fields) {
      const forward: Cue = { number, field, direction: 'forward' };
      const reverse: Cue = { number, field, direction: 'reverse' };
      const reverseUnlocked = (forwardReviews.get(cueKey(forward)) ?? 0) >= 2;
      if (Date.parse(data.cards[cueKey(forward)]?.due ?? entry.introduced) <= now.getTime()) due.push(forward);
      const inverse = data.cards[cueKey(reverse)];
      if (uniqueAnswer(data, number, field) && (inverse || reverseUnlocked) &&
          Date.parse(inverse?.due ?? entry.introduced) <= now.getTime()) due.push(reverse);
    }
  }

  due.sort((left, right) => {
    const dateFor = (cue: Cue) => Date.parse(data.cards[cueKey(cue)]?.due ?? data.entries[cue.number].introduced!);
    const priority = Number(!data.cards[cueKey(left)]) - Number(!data.cards[cueKey(right)]);
    return priority || dateFor(left) - dateFor(right);
  });
  const accuracy = recent.length ? recent.filter((review) => review.rating >= 3).length / recent.length : 1;
  const average = recent.length ? recent.reduce((sum, item) => sum + item.ms, 0) / recent.length / 1000 : 7;
  const secondsPerReview = Math.max(12, Math.min(60, average + 5));
  const seconds = data.preferences.minutes * 60;
  const today = localDay(now);
  const introducedToday = numbers.filter((number) => {
    const date = data.entries[number]?.introduced;
    return date && localDay(new Date(date)) === today;
  }).length;
  const availableSeconds = seconds - due.length * secondsPerReview;
  const cap = Math.max(0, Math.min(data.preferences.newPerDay - introducedToday,
    Math.floor(availableSeconds / 65)));
  const newCount = resume ? 0 : accuracy < 0.6 ? Math.min(cap, 1) : cap;
  const waiting = numbers.filter((number) => !data.entries[number]?.introduced);
  const first = waiting[0];
  const next = newCount > 0 && first !== undefined
    ? waiting.find((number) => number[0] === first[0] && complete(data.entries[number])) ?? first
    : undefined;
  return { due, queue: due.slice(0, Math.floor(seconds / secondsPerReview)), next, newCount, resume };
}
