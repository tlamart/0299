import { duplicates, mastery } from './collection.ts';
import { numberCues, sceneFor, type Challenge } from './exercises.ts';
import { introduce, reviewCard } from './schedule.ts';
import { complete, cueKey, fields, labels, numbers, type PaoData, type Rating } from './types.ts';

export const exerciseTypes = ['forward-person', 'forward-action', 'forward-object',
  'reverse-person', 'reverse-action', 'reverse-object', 'encode', 'decode', 'recognition', 'sequence'] as const;
export type ExerciseType = typeof exerciseTypes[number];
export const exerciseLabels: Record<ExerciseType, string> = {
  'forward-person': 'Nombre → Personne', 'forward-action': 'Nombre → Action', 'forward-object': 'Nombre → Objet',
  'reverse-person': 'Personne → Nombre', 'reverse-action': 'Action → Nombre', 'reverse-object': 'Objet → Nombre',
  encode: 'Six chiffres → Scène', decode: 'Scène → Six chiffres', recognition: 'Reconnaissance', sequence: 'Suite longue',
};
export type TrainingOptions = {
  duration: 0 | 5 | 10 | 20;
  sequenceLength: 2 | 3;
  types: ExerciseType[];
  order: 'adaptive' | 'random' | 'numeric' | 'type';
  novelty: 'all' | 'adaptive' | 'reviews';
  limit: number;
  scope: 'all' | 'selection' | 'decades' | 'difficult' | 'new';
  selection: string[];
  decades: string[];
  motion: boolean;
  vibration: boolean;
  theme: 'system' | 'light' | 'dark';
};
export const defaults: TrainingOptions = {
  duration: 5, sequenceLength: 2, types: exerciseTypes.slice(0, 8), order: 'adaptive', novelty: 'all', limit: 0,
  scope: 'all', selection: [], decades: [], motion: true, vibration: true, theme: 'system',
};

export function trainingOptions(value: unknown): TrainingOptions {
  if (!value || typeof value !== 'object') return { ...defaults };
  const input = value as Partial<TrainingOptions>;
  const list = (items: unknown, allowed: readonly string[]) =>
    Array.isArray(items) ? [...new Set(items.filter((item): item is string => allowed.includes(item)))] : [];
  const types = list(input.types, exerciseTypes) as ExerciseType[];
  return {
    duration: [0, 5, 10, 20].includes(input.duration ?? -1) ? input.duration! : defaults.duration,
    sequenceLength: input.sequenceLength === 3 ? 3 : 2,
    types: types.length ? types : defaults.types,
    order: input.order === 'random' || input.order === 'numeric' || input.order === 'type' ? input.order : 'adaptive',
    novelty: input.novelty === 'adaptive' || input.novelty === 'reviews' ? input.novelty : 'all',
    limit: Number.isInteger(input.limit) && input.limit! >= 0 && input.limit! <= 100 ? input.limit! : 0,
    scope: input.scope === 'selection' || input.scope === 'decades' || input.scope === 'difficult' || input.scope === 'new'
      ? input.scope : 'all',
    selection: list(input.selection, numbers), decades: list(input.decades, [...'0123456789']),
    motion: input.motion !== false, vibration: input.vibration !== false,
    theme: input.theme === 'light' || input.theme === 'dark' ? input.theme : 'system',
  };
}

export function upgradeData(data: PaoData): PaoData {
  return { ...data, preferences: { ...data.preferences,
    training: trainingOptions(data.preferences.training ?? { duration: data.preferences.minutes }),
  } };
}

export function encountered(data: PaoData): Set<string> {
  return new Set([
    ...Object.keys(data.cards).map((key) => key.slice(0, 2)),
    ...data.reviews.map((review) => review.number),
    ...data.attempts.flatMap((attempt) => attempt.cues.map((cue) => cue.number))]);
}

export type Target = string[] | 'difficult' | 'unmastered';
export type Question = Challenge & { type: ExerciseType; key: string };
export type Answer = { question: Question; rating: Rating; ms: number; newNumbers: string[]; record?: boolean };

export function reverseIsUnambiguous(data: PaoData, number: string, field: typeof fields[number]) {
  return !duplicates(data, number, data.entries[number], field).some((other) => complete(data.entries[other]));
}

export function nextQuestion(data: PaoData, options: TrainingOptions, history: Answer[],
  now: Date, target?: Target, random = Math.random, allowedRecallKeys?: ReadonlySet<string>): Question | undefined {
  const seen = encountered(data);
  const recent = new Map<string, number>();
  for (const review of data.reviews.slice(-250)) if (!review.obsolete) recent.set(cueKey(review), review.rating);
  const admitted = new Set(history.flatMap((answer) => answer.newNumbers));
  const returning = history.length === 0 && data.reviews.length > 0 &&
    now.getTime() - Date.parse(data.reviews.at(-1)!.at) >= data.preferences.pauseDays * 86_400_000;
  const ready = numbers.filter((number) => complete(data.entries[number]));
  const scope = ready.filter((number) => {
    if (Array.isArray(target)) return target.includes(number);
    if (target === 'unmastered') return ['created', 'learning'].includes(mastery(data, number));
    if (target === 'difficult' || options.scope === 'difficult') return fields.some((field) =>
      (['forward', 'reverse'] as const).some((direction) => (recent.get(cueKey({ number, field, direction })) ?? 4) <= 2));
    if (options.scope === 'selection') return options.selection.includes(number);
    if (options.scope === 'decades') return options.decades.includes(number[0]);
    if (options.scope === 'new') return !seen.has(number) || admitted.has(number);
    return true;
  });
  const eligible = scope.filter((number) => target || seen.has(number) ||
    (options.novelty !== 'reviews' && (options.order !== 'adaptive' || options.novelty !== 'adaptive' ||
      options.limit === 0 || admitted.size < options.limit)));
  const remaining = !target && options.order === 'adaptive' && options.novelty === 'adaptive' && options.limit > 0
    ? options.limit - admitted.size : Number.POSITIVE_INFINITY;
  const counts = new Map<string, number>();
  const last = new Map<string, number>();
  const byKey = new Map<string, number>();
  const outcomes = new Map<string, Rating>();
  const typeCounts = new Map<ExerciseType, number>();
  history.forEach(({ question, rating }, index) => {
    for (const number of new Set(question.cues.map((cue) => cue.number))) {
      counts.set(number, (counts.get(number) ?? 0) + 1);
      last.set(number, index);
    }
    typeCounts.set(question.type, (typeCounts.get(question.type) ?? 0) + 1);
    byKey.set(question.key, index);
    outcomes.set(question.key, rating);
  });
  const exposure = (number: string) => counts.get(number) ?? 0;
  const questions: Question[] = [];
  for (const type of options.types) {
    if (type === 'encode' || type === 'decode' || type === 'sequence') {
      const pools = fields.map((field) => eligible.filter((number) =>
        type === 'encode' || reverseIsUnambiguous(data, number, field)));
      if (pools.some((pool) => !pool.length)) continue;
      const length = type === 'sequence' ? options.sequenceLength : 1;
      const sampled = new Set<string>();
      for (const anchor of eligible) {
        const used = new Set<string>([anchor]);
        const position = pools.findIndex((pool) => pool.includes(anchor));
        if (position < 0) continue;
        const sequence = Array.from({ length }, (_, group) => pools.map((pool, index) => {
          if (group === 0 && index === position) return anchor;
          const allowance = [...used].filter((number) => !seen.has(number)).length < remaining;
          const admissible = pool.filter((number) => allowance || seen.has(number) || used.has(number));
          const distinct = admissible.filter((number) => !used.has(number));
          const pick = [...(distinct.length ? distinct : admissible)].sort((a, b) => exposure(a) - exposure(b) ||
            (last.get(a) ?? -1) - (last.get(b) ?? -1))[0];
          if (!pick) return '--';
          used.add(pick);
          return pick;
        }).join('')).join('');
        if (sequence.includes('-') || sampled.has(sequence)) continue;
        sampled.add(sequence);
        const cues = numberCues(sequence);
        const newCount = new Set(cues.filter((cue) => !seen.has(cue.number)).map((cue) => cue.number)).size;
        if (!target && options.order === 'adaptive' && options.novelty === 'adaptive' &&
          options.limit > 0 && admitted.size + newCount > options.limit) continue;
        const scene = sceneFor(data, sequence);
        questions.push({ type, key: `${type}:${sequence}`, mode: type, level: length, cues, scene,
          prompt: type === 'decode' ? scene.join(' · ') : sequence.match(/.{6}/g)!.join(' '),
          answer: type === 'encode' ? scene.join(' · ') : sequence });
      }
      continue;
    }
    for (const number of eligible) for (const field of fields) {
      const value = data.entries[number][field];
      if (type === 'recognition') {
        const alternatives = [...new Set(ready.map((other) => data.entries[other][field]))]
          .filter((other) => other !== value && !duplicates(data, number, data.entries[number], field)
            .some((id) => data.entries[id][field] === other)).slice(0, 3);
        if (!alternatives.length) continue;
        alternatives.splice(Math.floor(random() * (alternatives.length + 1)), 0, value);
        questions.push({ type, mode: 'recognition', key: `recognition:${number}:${field}`, level: alternatives.length,
          prompt: number, answer: value, choices: alternatives, cues: [{ number, field, direction: 'forward' }] });
        continue;
      }
      const direction: 'forward' | 'reverse' = type.startsWith('forward') ? 'forward' : 'reverse';
      if (type !== `${direction}-${field}`) continue;
      const cue = { number, field, direction } as const;
      const key = cueKey(cue);
      if ((allowedRecallKeys && !allowedRecallKeys.has(key)) ||
          (direction === 'reverse' && !reverseIsUnambiguous(data, number, field))) continue;
      questions.push({ type, key, mode: direction === 'forward' ? 'direct' : 'inverse',
        level: 1, prompt: direction === 'forward' ? number : value,
        answer: direction === 'forward' ? value : number, cues: [cue] });
    }
  }
  if (!questions.length) return undefined;
  const distance = (question: Question) => history.length - (byKey.get(question.key) ?? -100);
  const spaced = questions.filter((question) => distance(question) >= 4);
  const pool = spaced.length ? spaced : questions.filter((question) => distance(question) > 1);
  const available = pool.length ? pool : questions;
  const minimum = (question: Question) => Math.min(...question.cues.map((cue) => exposure(cue.number)));
  const least = Math.min(...available.map(minimum));
  const candidates = available.filter((question) => minimum(question) === least);
  const corrections = candidates.filter((question) => outcomes.get(question.key) === 1 && distance(question) >= 4);
  if (corrections.length) return corrections.sort((a, b) => distance(b) - distance(a))[0];
  if (options.order === 'random') return candidates[Math.floor(random() * candidates.length)];
  if (options.order === 'numeric' || options.order === 'type') {
    return candidates.sort((a, b) => (options.order === 'type' ? (typeCounts.get(a.type) ?? 0) - (typeCounts.get(b.type) ?? 0) || options.types.indexOf(a.type) - options.types.indexOf(b.type)
      : a.cues[0].number.localeCompare(b.cues[0].number)) || distance(b) - distance(a))[0];
  }
  const weights = candidates.map((question) => {
    const cue = question.cues[0];
    const card = data.cards[cueKey(cue)];
    const active = question.mode === 'direct' || question.mode === 'inverse';
    const due = active && card && Date.parse(card.due) <= now.getTime();
    const hard = active && (recent.get(cueKey(cue)) ?? 4) <= 2;
    const nearby = question.cues.some(({ number }) => history.length - (last.get(number) ?? -100) <= 2);
    return (1 + (due ? returning ? 6 : 4 : 0) + (hard ? 2 : 0) +
      (question.cues.some(({ number }) => !seen.has(number)) ? 3 : 0) +
      3 / (1 + (typeCounts.get(question.type) ?? 0))) * (nearby ? 0.3 : 1);
  });
  let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
  return candidates.find((_, index) => (draw -= weights[index]) < 0) ?? candidates.at(-1);
}

export function recordAnswer(data: PaoData, question: Question, rating: Rating, ms: number, now: Date, responseId?: string): PaoData {
  if (responseId && (data.reviews.some((review) => review.responseId === responseId) ||
    data.attempts.some((attempt) => attempt.responseId === responseId))) return data;
  let next = data;
  for (const { number } of question.cues) next = introduce(next, number, now);
  if (question.mode === 'direct' || question.mode === 'inverse') {
    return reviewCard(next, question.cues[0], rating, ms, now, responseId);
  }
  return { ...next, attempts: [...next.attempts, {
    at: now.toISOString(), mode: question.mode, level: question.level, cues: question.cues,
    correct: rating > 1, rating, ms, ...(responseId ? { responseId } : {}),
  }] };
}

export function questionLabel(question: Question) {
  return question.choices ? `Reconnaissance · ${labels[question.cues[0].field]}` : exerciseLabels[question.type];
}


export function feedbackEnabled(options: TrainingOptions, reduceMotion: boolean) {
  return { motion: options.motion && !reduceMotion, vibration: options.vibration };
}
