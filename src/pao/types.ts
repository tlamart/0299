import type { ChallengeResult } from './challenges.ts';
import type { HabitOptions } from './habit.ts';
import type { PersonalScene } from './scenes.ts';
import type { DailyProgress } from './daily.ts';
import type { TrainingOptions } from './training.ts';
import type { Card } from 'ts-fsrs';

export const fields = ['person', 'action', 'object'] as const;
export type Field = typeof fields[number];
export const labels: Record<Field, string> = { person: 'Personne', action: 'Action', object: 'Objet' };
export const numbers = Array.from({ length: 100 }, (_, index) => String(index).padStart(2, '0'));
export const ratings = [1, 2, 3, 4] as const;
export type Rating = typeof ratings[number];
export const modes = ['direct', 'inverse', 'chrono', 'recognition', 'encode', 'decode', 'sequence'] as const;
export type Mode = typeof modes[number];
export type Association = Record<Field, string> & { note: string; introduced?: string; completedAt?: string | null };
export type Direction = 'forward' | 'reverse';
export type Cue = { number: string; field: Field; direction: Direction };
export type ScheduledCard = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string };
export type Review = Cue & { at: string; rating: Rating; ms: number; obsolete?: true; practice?: true; responseId?: string };
export type Attempt = { at: string; mode: Mode; level: number; correct: boolean; rating?: Rating; responseId?: string; ms: number; cues: Cue[] };
export const cueKey = ({ number, field, direction }: Cue) => `${number}:${field}:${direction}`;

export type Preferences = {
  minutes: number;
  newPerDay: number;
  fastSeconds: number;
  pauseDays: number;
  dailyGoal: number;
  weeklyGoal: number;
  category: string;
  training?: TrainingOptions;
  habit?: HabitOptions;
};
export const defaultPreferences: Preferences = {
  minutes: 5, newPerDay: 3, fastSeconds: 4, pauseDays: 7,
  dailyGoal: 0, weeklyGoal: 0, category: '',
};
export type PaoData = {
  entries: Record<string, Association>;
  cards: Record<string, ScheduledCard>;
  reviews: Review[];
  attempts: Attempt[];
  preferences: Preferences;
  daily?: DailyProgress;
  scenes?: PersonalScene[];
  challenges?: ChallengeResult[];
};
export function emptyData(): PaoData {
  return { entries: {}, cards: {}, reviews: [], attempts: [], preferences: { ...defaultPreferences } };
}

export const complete = (entry?: Association): entry is Association =>
  !!entry && fields.every((field) => entry[field].trim().length > 0);

export function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
