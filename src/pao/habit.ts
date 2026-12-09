import { mastery } from './collection.ts';
import { complete, localDay, numbers, type PaoData } from './types.ts';

export const routines = ['Après le café', 'Après le déjeuner', 'En rentrant', 'Avant de dormir'] as const;
export type HabitOptions = { enabled: boolean; hour: number; minute: number; routine: string; sound: boolean };
export const habitDefaults: HabitOptions = { enabled: false, hour: 19, minute: 0, routine: '', sound: false };
export const habitOptions = (data: PaoData) => data.preferences.habit ?? habitDefaults;

const offset = (date: Date, count: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count, 12);
const dateAt = (day: string) => new Date(`${day}T12:00:00`);
const week = (date: Date) => localDay(offset(date, -((date.getDay() + 6) % 7)));
const dayBefore = (day: string, count = 1) => localDay(offset(dateAt(day), -count));

const challengeRecalls = (data: PaoData) => (data.challenges ?? []).flatMap((run) =>
  run.answers.filter((answer) => answer.covered.some((key) => /^\d{2}:/.test(key))));

export function activeDays(data: PaoData, now: Date) {
  return new Set([...data.reviews.map((event) => event.at), ...challengeRecalls(data).map((event) => event.at), ...(data.scenes ?? []).flatMap((scene) => scene.reviews.map((event) => event.at))]
    .filter((at) => Date.parse(at) <= +now).map((at) => localDay(new Date(at))));
}

export function habitCalendar(data: PaoData, now = new Date()) {
  const active = activeDays(data, now);
  const protectedDays = new Set<string>();
  const used = new Set<string>();
  let previous: string | undefined;
  let length = 0;
  let record = 0;
  for (const day of [...active].sort()) {
    const gap = dayBefore(day);
    if (previous === gap) length++;
    else if (previous === dayBefore(day, 2) && !used.has(week(dateAt(gap)))) {
      used.add(week(dateAt(gap)));
      protectedDays.add(gap);
      length++;
    } else length = 1;
    record = Math.max(record, length);
    previous = day;
  }
  const today = localDay(now);
  const yesterday = dayBefore(today);
  const pending = previous === dayBefore(today, 2) && !used.has(week(dateAt(yesterday)));
  return { active, protectedDays, pending, record, current: previous === today || previous === yesterday || pending ? length : 0 };
}

export function reminderDates(data: PaoData, now: Date, count = 30) {
  const settings = habitOptions(data);
  if (!settings.enabled) return [];
  const active = activeDays(data, now);
  return Array.from({ length: count }, (_, index) => {
    const date = offset(now, index);
    date.setHours(settings.hour, settings.minute, 0, 0);
    return date;
  }).filter((date) => +date > +now && !active.has(localDay(date)));
}

export function weeklyHabit(data: PaoData, now: Date) {
  const end = localDay(now);
  const start = localDay(offset(now, -6));
  const previous = localDay(offset(now, -13));
  const inRange = (at: string, since: string, until: string) => {
    const day = localDay(new Date(at));
    return day >= since && day <= until && Date.parse(at) <= +now;
  };
  const reviewed = data.reviews.filter((event) => inRange(event.at, start, end));
  const past = data.reviews.filter((event) => inRange(event.at, previous, dayBefore(start)));
  const arcade = challengeRecalls(data).filter((event) => inRange(event.at, start, end));
  const sceneReviews = (data.scenes ?? []).flatMap((scene) => scene.reviews).filter((event) => inRange(event.at, start, end));
  const direct = (items: typeof reviewed) => {
    const selected = items.filter((event) => event.direction === 'forward' && event.field === 'person' && !event.practice && !event.obsolete);
    const correct = selected.filter((event) => event.rating > 1);
    return { count: selected.length, accuracy: selected.length ? correct.length / selected.length : null,
      speed: correct.length ? correct.reduce((sum, event) => sum + event.ms, 0) / correct.length : null };
  };
  const before = direct(past);
  const current = direct(reviewed);
  const baseline = Date.parse(`${start}T00:00:00`);
  const earlier = { ...data, reviews: data.reviews.filter(({ at }) => Date.parse(at) < baseline),
    attempts: data.attempts.filter(({ at }) => Date.parse(at) < baseline) };
  const reached = (states: string[]) => numbers.filter((number) =>
    states.includes(mastery(data, number)) && !states.includes(mastery(earlier, number))).length;
  return { days: [...activeDays(data, now)].filter((day) => day >= start).length,
    ms: [...reviewed, ...sceneReviews, ...arcade, ...data.attempts.filter((event) => inRange(event.at, start, end))]
      .reduce((sum, event) => sum + event.ms, 0),
    created: Object.values(data.entries).filter((entry) => entry.completedAt && inRange(entry.completedAt, start, end)).length,
    memorized: reached(['memorized', 'automatic', 'operational']), automatic: reached(['automatic', 'operational']),
    recalls: reviewed.length + sceneReviews.length + arcade.length, current, before };
}

export function paceAdvice(data: PaoData, now: Date, weekStats = weeklyHabit(data, now)) {
  const { current, days } = weekStats;
  if (current.count < 12 || days < 3) return undefined;
  const due = Object.values(data.cards).filter(({ due }) => Date.parse(due) <= +now).length;
  const recent = data.reviews.filter((event) => !event.obsolete &&
    Date.parse(event.at) >= +offset(now, -6) - 12 * 3600000);
  const difficult = recent.filter((event) => event.rating <= 2).length / Math.max(1, recent.length);
  const goal = data.preferences.newPerDay;
  if (due > 25 || (current.accuracy ?? 0) < .75 || difficult > .3 || (current.speed ?? 0) > 8000) {
    return goal > 0 ? Math.max(0, goal - 1) : undefined;
  }
  if (due < 10 && days >= 5 && (current.accuracy ?? 0) >= .9 && difficult < .15 &&
      (current.speed ?? Infinity) < 4000 && goal < 10 && numbers.some((number) => !complete(data.entries[number]))) return goal + 1;
}
