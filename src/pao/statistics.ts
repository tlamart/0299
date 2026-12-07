import { mastery } from './collection.ts';
import { localDay, numbers, type Attempt, type PaoData } from './types.ts';

const average = (values: number[]) =>
  values.length ? values.reduce((sum, item) => sum + item, 0) / values.length : null;

export function summaries(data: PaoData, now: Date) {
  const states = numbers.map((number) => mastery(data, number));
  const created = states.filter((state) => state !== 'empty').length;
  const memorized = states.filter((state) => ['memorized', 'automatic', 'operational'].includes(state)).length;
  const automatic = states.filter((state) => ['automatic', 'operational'].includes(state)).length;
  const operational = states.filter((state) => state === 'operational').length;
  const today = localDay(now);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) =>
    localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index)));
  const direct = data.reviews.filter((review) => review.direction === 'forward');
  const difficult = numbers.flatMap((number) => {
    const reviews = data.reviews.filter((review) => review.number === number && !review.obsolete).slice(-12);
    if (!reviews.length) return [];
    return [{ number, count: reviews.length, difficult: reviews.filter((review) => review.rating <= 2).length }];
  }).filter((entry) => entry.difficult > 0)
    .sort((left, right) => right.difficult / right.count - left.difficult / left.count || right.count - left.count).slice(0, 5);
  const groups = new Map<string, Attempt[]>();
  for (const item of data.attempts) {
    const key = `${item.mode}:${item.level}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return {
    created, memorized, automatic, operational, difficult,
    daily: data.reviews.filter((review) => localDay(new Date(review.at)) === today).length,
    weekly: data.reviews.filter((review) => Date.parse(review.at) >= monday.getTime()).length,
    lastDays: days.map((day) => {
      const reviews = direct.filter((review) => localDay(new Date(review.at)) === day);
      return { day, count: reviews.length,
        accuracy: average(reviews.map((review) => Number(review.rating >= 3))),
        ms: average(reviews.filter((review) => review.rating >= 3).map((review) => review.ms)) };
    }),
    exercises: [...groups.values()].map((group) => {
      const correct = group.filter((item) => item.correct);
      return { mode: group[0].mode, level: group[0].level, total: group.length,
        accuracy: correct.length / group.length, ms: average(correct.map((item) => item.ms)),
        record: correct.reduce<number | null>((best, item) => best === null ? item.ms : Math.min(best, item.ms), null),
      };
    }),
  };
}
