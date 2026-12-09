import { challengeKinds } from './challenges.ts';
import { parseSceneNumber, sceneParts } from './scenes.ts';
import type { HabitOptions } from './habit.ts';
import { dailyDay, dailyPhases, type DailyProgress } from './daily.ts';
import { trainingOptions } from './training.ts';
import { cueKey, defaultPreferences, fields, modes, ratings,
  type Cue, type PaoData, type Preferences } from './types.ts';

export const backupLimit = 12 * 1024 * 1024;

export const preferenceRanges = {
  minutes: [1, 30], newPerDay: [0, 10], fastSeconds: [1, 20], pauseDays: [2, 60],
  dailyGoal: [0, 100], weeklyGoal: [0, 500],
} as const;

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const isRecordCue = (value: unknown): value is Record<string, unknown> & Cue => cue(value);
const between = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const integer = (value: unknown, min: number, max: number): value is number =>
  between(value, min, max) && Number.isInteger(value);
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.length <= max;
const date = (value: unknown): value is string => typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const paoNumber = (value: unknown): value is string => typeof value === 'string' && /^\d{2}$/.test(value);
const oneOf = <T>(items: readonly T[], value: unknown): value is T => items.includes(value as T);

function cue(value: unknown): value is Cue {
  return record(value) && paoNumber(value.number) && oneOf(fields, value.field) &&
    (value.direction === 'forward' || value.direction === 'reverse');
}

function validCard(card: unknown) {
  return record(card) && date(card.due) && (card.last_review === undefined || date(card.last_review)) &&
    between(card.stability, 0, 365000) && between(card.difficulty, 0, 10) &&
    between(card.scheduled_days, 0, 365000) && integer(card.learning_steps, 0, 100) &&
    integer(card.reps, 0, 1000000) && integer(card.lapses, 0, 1000000) && integer(card.state, 0, 3);
}
const eventId = (value: unknown) => text(value, 80) && /^[a-z0-9:-]+$/.test(value);
function uniqueIds(items: unknown[] & { length: number }) {
  const ids = new Set<string>();
  for (const item of items) {
    if (!record(item) || !eventId(item.id) || ids.has(item.id as string)) return false;
    ids.add(item.id as string);
  }
  return true;
}
function validScenes(items: unknown) {
  if (!Array.isArray(items) || items.length > 2000 || !uniqueIds(items)) return false;
  return items.every((scene) => {
    if (!record(scene) || !text(scene.original, 260) || !text(scene.title, 100) || !scene.title.trim() ||
        !text(scene.digits, 120) || scene.digits !== parseSceneNumber(scene.original) ||
        !text(scene.note, 1000) || !text(scene.format, 60) || !integer(scene.version, 1, 1000000)) return false;
    return Array.isArray(scene.descriptions) && scene.descriptions.length === Math.ceil(scene.digits.length / 6) &&
      scene.descriptions.every((description) => text(description, 500)) &&
      Array.isArray(scene.snapshot) && scene.snapshot.length === sceneParts(scene.digits).length &&
      scene.snapshot.every((part) => part === null || text(part, 120)) &&
      (scene.card === undefined || validCard(scene.card)) &&
      Array.isArray(scene.reviews) && scene.reviews.length <= 200000 && scene.reviews.every((review) =>
        record(review) && date(review.at) && typeof review.correct === 'boolean' &&
        integer(review.version, 1, scene.version as number) && integer(review.ms, 0, 86400000));
  });
}
function validChallenges(items: unknown) {
  return Array.isArray(items) && items.length <= 20000 && uniqueIds(items) && items.every((result) =>
    record(result) && date(result.at) && oneOf(challengeKinds, result.kind) && text(result.scope, 10) &&
    text(result.rules, 512) && integer(result.ms, 0, Number.MAX_SAFE_INTEGER) &&
    Array.isArray(result.answers) && result.answers.length > 0 && result.answers.length <= 10000 &&
    result.answers.every((answer) => record(answer) && date(answer.at) && text(answer.key, 100) && typeof answer.success === 'boolean' &&
      integer(answer.ms, 0, 86400000) && (answer.memoryMs === undefined || integer(answer.memoryMs, 0, 86400000)) &&
      Array.isArray(answer.covered) && answer.covered.length >= 1 && answer.covered.length <= 30 &&
      answer.covered.every((key) => text(key, 40) && /^(?:[0-9]{2}:(?:person|action|object):(?:forward|reverse)|(?:encode|decode|sequence):[0-9]{2})$/.test(key))));
}

export function encodeBackup(data: PaoData, installation: number, now = new Date()): string {
  return JSON.stringify({ format: 'pao-0299', version: 3, savedAt: now.toISOString(), installation, data });
}

export function decodeBackup(source: string): { data: PaoData; installation: number } {
  const fail = (): never => { throw new Error('Ce fichier ne correspond pas à une sauvegarde PAO valide.'); };
  if (source.length > backupLimit) return fail();
  let decoded: unknown;
  try { decoded = JSON.parse(source); } catch { return fail(); }
  if (!record(decoded) || decoded.format !== 'pao-0299' || (decoded.version !== 1 && decoded.version !== 2 && decoded.version !== 3) ||
      !date(decoded.savedAt) || !integer(decoded.installation, 0, Number.MAX_SAFE_INTEGER) || !record(decoded.data)) return fail();
  const data = decoded.data;
  if (!record(data.entries) || !record(data.cards) || !record(data.preferences) ||
      !Array.isArray(data.reviews) || !Array.isArray(data.attempts) ||
      data.reviews.length > 200000 || data.attempts.length > 200000) return fail();

  let daily: DailyProgress | undefined;
  if (decoded.version >= 2 && data.daily !== undefined) {
    if (!record(data.daily) || typeof data.daily.day !== 'string' || !dailyDay(data.daily.day) ||
        !oneOf(dailyPhases, data.daily.phase)) return fail();
    daily = { day: data.daily.day, phase: data.daily.phase };
  }
  const entries = data.entries;
  if (Object.entries(entries).some(([number, entry]) => !paoNumber(number) || !record(entry) ||
      !fields.every((field) => text(entry[field], 120) && entry[field] === (entry[field] as string).trim()) ||
      (entry.completedAt !== undefined && entry.completedAt !== null && !date(entry.completedAt)) ||
      !text(entry.note, 1000) || (entry.introduced !== undefined && !date(entry.introduced)))) return fail();
  const activeCues = new Set(Object.keys(entries).flatMap((number) => fields
    .flatMap((field) => (entries[number] as Record<string, string>)[field] ? ['forward', 'reverse'].map((direction) =>
      `${number}:${field}:${direction}`) : [])));
  if (Object.entries(data.cards).some(([key, card]) => !activeCues.has(key) || !validCard(card))) return fail();
  if (decoded.version === 3) {
    if (data.scenes !== undefined && !validScenes(data.scenes)) return fail();
    if (data.challenges !== undefined && !validChallenges(data.challenges)) return fail();
  }
  if (data.reviews.some((review) => !isRecordCue(review) || (review.obsolete !== true && !activeCues.has(cueKey(review))) ||
      (review.practice !== undefined && review.practice !== true) ||
      (review.obsolete !== undefined && review.obsolete !== true) ||
      (review.responseId !== undefined && !text(review.responseId, 80)) ||
      !date(review.at) || !oneOf(ratings, review.rating) || !integer(review.ms, 0, 86400000))) return fail();
  if (data.attempts.some((attempt) => !record(attempt) || (attempt.responseId !== undefined && !text(attempt.responseId, 80)) || !date(attempt.at) || !oneOf(modes, attempt.mode) ||
      !integer(attempt.level, 1, attempt.mode === 'recognition' ? 4 : 3) || typeof attempt.correct !== 'boolean' || !integer(attempt.ms, 0, 86400000) ||
      (attempt.rating !== undefined && (!oneOf(ratings, attempt.rating) || attempt.correct !== (attempt.rating > 1))) ||
      !Array.isArray(attempt.cues) || attempt.cues.length > 9 ||
      attempt.cues.some((item) => !cue(item) || !activeCues.has(cueKey(item))))) return fail();

  const preferences = { ...defaultPreferences };
  Object.entries(preferenceRanges).forEach(([key, [min, max]]) => {
    const field = key as keyof typeof preferenceRanges;
    const value = (data.preferences as Record<string, unknown>)[field];
    if (!integer(value, min, max)) return fail();
    preferences[field] = value;
  });
  if (!text(data.preferences.category, 60)) return fail();
  preferences.category = data.preferences.category;
  if (data.preferences.training !== undefined) preferences.training = trainingOptions(data.preferences.training);
  if (decoded.version === 3 && data.preferences.habit !== undefined) {
    const habit = data.preferences.habit;
    if (!record(habit) || typeof habit.enabled !== 'boolean' || typeof habit.sound !== 'boolean' ||
        !integer(habit.hour, 0, 23) || !integer(habit.minute, 0, 59) || !text(habit.routine, 70)) return fail();
    preferences.habit = habit as HabitOptions;
  }

  const verified = data as unknown as Omit<PaoData, 'preferences'> & { preferences: Preferences };
  return { installation: decoded.installation, data: {
    entries: verified.entries, cards: verified.cards, reviews: verified.reviews, attempts: verified.attempts, preferences,
    ...(daily ? { daily } : {}),
    ...(decoded.version === 3 && verified.scenes ? { scenes: verified.scenes } : {}),
    ...(decoded.version === 3 && verified.challenges ? { challenges: verified.challenges } : {}),
  } };
}
