import { missingSceneNumbers } from './scenes.ts';
import { mastery } from './collection.ts';
import { defaults, nextQuestion, reverseIsUnambiguous, type Answer, type TrainingOptions } from './training.ts';
import { complete, cueKey, fields, localDay, numbers, type PaoData } from './types.ts';

export const dailyPhases = ['review', 'create', 'learn', 'summary'] as const;
export type DailyPhase = typeof dailyPhases[number];
export type DailyTraining = Extract<DailyPhase, 'review' | 'learn'>;
export type DailyProgress = { day: string; phase: DailyPhase };

export function dailyDay(value?: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value ? value : undefined;
}

export function dailyPhase(data: PaoData, day: string): DailyPhase {
  return data.daily?.day === day ? data.daily.phase : 'review';
}

export function advanceDaily(data: PaoData, from: DailyPhase, day: string, now: Date): PaoData {
  const phase = dailyPhases[dailyPhases.indexOf(from) + 1];
  if (!phase || day !== localDay(now) || dailyPhase(data, day) !== from) return data;
  return { ...data, daily: { day, phase } };
}

const occurredOn = (at: string | null | undefined, day: string) => !!at && localDay(new Date(at)) === day;

export function nextDailyCreation(data: PaoData, after?: string, prioritizeScenes = false) {
  const priority = prioritizeScenes ? missingSceneNumbers(data)[0]?.[0] : undefined;
  if (priority && !complete(data.entries[priority])) return priority;
  const first = after === undefined ? 0 : (Number(after) + 1) % numbers.length;
  return [...numbers.slice(first), ...numbers.slice(0, first)].find((number) => !complete(data.entries[number]));
}

function dailyQueues(data: PaoData, day: string, now: Date) {
  const start = Date.parse(`${day}T00:00:00`);
  const earlier = new Set<string>();
  for (const review of data.reviews) {
    if (!review.obsolete && Date.parse(review.at) < start) earlier.add(review.number);
  }
  for (const [key, card] of Object.entries(data.cards)) {
    if (card.last_review && Date.parse(card.last_review) < start) earlier.add(key.slice(0, 2));
  }

  const study: string[] = [];
  const previous: string[] = [];
  const due = new Set<string>();
  for (const number of numbers) {
    const entry = data.entries[number];
    if (!complete(entry)) continue;
    if (!earlier.has(number) || occurredOn(entry.completedAt, day)) {
      study.push(number);
      continue;
    }
    previous.push(number);
    for (const field of fields) for (const direction of ['forward', 'reverse'] as const) {
      const key = cueKey({ number, field, direction });
      const card = data.cards[key];
      if (card && Date.parse(card.due) <= now.getTime() &&
          (direction === 'forward' || reverseIsUnambiguous(data, number, field))) due.add(key);
    }
  }
  return { study, previous, due };
}

export function planDaily(data: PaoData, day: string, now: Date) {
  const { study, due } = dailyQueues(data, day, now);
  const created = numbers.filter((number) => occurredOn(data.entries[number]?.completedAt, day)).length;
  return { study, dueCount: due.size, created, goal: data.preferences.newPerDay, missing: nextDailyCreation(data) };
}

export function nextDailyQuestion(data: PaoData, options: TrainingOptions, history: Answer[], now: Date,
  session: { phase: DailyTraining; day: string }, extended = false, random = Math.random) {
  const { study, previous, due } = dailyQueues(data, session.day, now);
  const recalls = defaults.types.slice(0, 6);
  const worked = new Set(history.filter(({ question }) => question.mode === 'direct' || question.mode === 'inverse')
    .map(({ question }) => question.cues[0].number));
  const types = session.phase === 'learn' && study.filter((number) => worked.has(number)).length >= 3
    ? defaults.types : recalls;
  return nextQuestion(data, { ...options, order: 'adaptive', types }, history, now,
    session.phase === 'review' ? previous : study, random,
    session.phase === 'review' && !extended ? due : undefined);
}

export function summarizeDaily(data: PaoData, day: string) {
  const reviews = data.reviews.filter((event) => occurredOn(event.at, day));
  const attempts = data.attempts.filter((event) => occurredOn(event.at, day));
  const sceneReviews = (data.scenes ?? []).flatMap((scene) => scene.reviews).filter((event) => occurredOn(event.at, day));
  const worked = new Set([...reviews.map(({ number }) => number),
    ...attempts.flatMap(({ cues }) => cues.map(({ number }) => number))]).size;
  const recallMs = [...reviews, ...attempts, ...sceneReviews].reduce((sum, event) => sum + event.ms, 0);
  const memorized = numbers.filter((number) => ['memorized', 'automatic', 'operational'].includes(mastery(data, number))).length;
  return { recalls: reviews.length + sceneReviews.length, worked, recallMs, memorized,
    success: reviews.filter(({ rating }) => rating > 1).length + sceneReviews.filter(({ correct }) => correct).length };
}
