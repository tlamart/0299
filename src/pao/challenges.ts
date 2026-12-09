import { mastery } from './collection.ts';
import { numberCues, sceneFor, type Challenge } from './exercises.ts';
import { defaults, exerciseTypes, nextQuestion, reverseIsUnambiguous, type Answer, type ExerciseType, type Question } from './training.ts';
import { complete, cueKey, fields, localDay, numbers, type PaoData } from './types.ts';
import { habitCalendar } from './habit.ts';

export const challengeKinds = ['speed', 'perfect', 'memory', 'chapter', 'final'] as const;
export type ChallengeKind = typeof challengeKinds[number];
export type TrialAnswer = { at: string; key: string; covered: string[]; success: boolean; ms: number; memoryMs?: number };
export type ChallengeResult = { id: string; at: string; kind: ChallengeKind; scope: string; rules: string; ms: number; answers: TrialAnswer[] };
export const challengeNames: Record<ChallengeKind, string> = {
  speed: 'Speed Recall', perfect: 'Perfect Run', memory: 'Memory Rush', chapter: 'Défi de chapitre', final: 'Examen final',
};
export const chapterNumbers = (digit: string) => numbers.filter((number) => number[0] === digit);
export const compatibleKey = (kind: ChallengeKind, scope: string, pool: string[], type: string, length: number, version: string) =>
  [kind, scope, pool.join(','), type, length, kind === 'speed' ? 60 : '-', kind === 'memory' ? 'objectif' : 'auto', version].join('|');

export function uniqueRecallKeys(data: PaoData, pool: string[]) {
  return pool.filter((number) => complete(data.entries[number])).flatMap((number) => fields.flatMap((field) => [
    cueKey({ number, field, direction: 'forward' }),
    ...(reverseIsUnambiguous(data, number, field) ? [cueKey({ number, field, direction: 'reverse' })] : []),
  ]));
}

function numericChallenge(data: PaoData, digits: string, mode: 'encode' | 'decode' | 'sequence'): Question {
  const scene = sceneFor(data, digits);
  const challenge: Challenge = {
    mode, level: digits.length / 6, scene, cues: numberCues(digits),
    prompt: mode === 'decode' ? scene.join(' · ') : digits.match(/.{6}/g)!.join(' '),
    answer: mode === 'encode' ? scene.join(' · ') : digits,
  };
  return { ...challenge, type: mode, key: `${mode}:${digits}` };
}

export function memoryQuestion(data: PaoData, pool: string[], level: number, random = Math.random) {
  if (!pool.length) return undefined;
  const length = Math.min(10, Math.max(1, level)) * 3;
  const digits = Array.from({ length }, () => pool[Math.floor(random() * pool.length)]).join('');
  return numericChallenge(data, digits, 'sequence');
}

const recalls = exerciseTypes.slice(0, 6);
export function arcadeQuestion(data: PaoData, pool: string[], type: ExerciseType | 'mixed', history: Answer[]) {
  return nextQuestion(data, { ...defaults, types: type === 'mixed' ? recalls : [type] }, history, new Date(), pool);
}

export function coveredBy(question: Question) {
  return question.mode === 'direct' || question.mode === 'inverse' ? [question.key]
    : [...new Set(question.cues.map(({ number }) => `${question.mode}:${number}`))];
}

function scopeResults(data: PaoData, kind: 'chapter' | 'final', scope: string) {
  return (data.challenges ?? []).filter((run) => run.kind === kind && run.scope === scope);
}

export function evidenceVersions(data: PaoData, pool: string[]) {
  // A change to a cue invalidates exam evidence, including composite evidence.
  const text = JSON.stringify(pool.map((number) => fields.map((field) => data.entries[number]?.[field] ?? '')));
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16);
}

function evidence(data: PaoData, kind: 'chapter' | 'final', scope: string, pool: string[], history: TrialAnswer[] = [], excludeId?: string) {
  const version = evidenceVersions(data, pool);
  const sessions = scopeResults(data, kind, scope).filter((run) => run.id !== excludeId && run.rules.endsWith(`|${version}`));
  return [...sessions.flatMap((run) => run.answers), ...history];
}

export function examQuestion(data: PaoData, kind: 'chapter' | 'final', scope: string, pool: string[], recent: TrialAnswer[], excludeId?: string) {
  const answers = evidence(data, kind, scope, kind === 'chapter' ? chapterNumbers(scope) : pool, recent, excludeId);
  const counts = new Map<string, number>();
  for (const answer of answers) for (const key of answer.covered) {
    counts.set(key, (counts.get(key) ?? 0) + (answer.success ? 4 : 1));
  }
  const last = new Set(recent.slice(-3).flatMap((answer) => answer.covered));
  const recallKeys = uniqueRecallKeys(data, pool);
  const exercise = (recent.length + 1) % 4 === 0;
  if (exercise || !recallKeys.length) {
    const candidates = (kind === 'final' ? ['encode', 'decode', 'sequence'] as const : ['encode', 'decode'] as const)
      .flatMap((mode) => pool.map((number) => ({ mode, number, key: `${mode}:${number}`,
        positions: fields.map((field, index) => mode === 'decode' && !reverseIsUnambiguous(data, number, field) ? -1 : index).filter((i) => i >= 0),
      }))).filter(({ positions }) => positions.length);
    candidates.sort((a, b) => (counts.get(a.key) ?? 0) - (counts.get(b.key) ?? 0));
    const choice = candidates.find(({ key }) => !last.has(key)) ?? candidates[0];
    if (choice) {
      const positions = choice.mode === 'sequence' ? [...fields, ...fields] : fields;
      const used = new Set([choice.number]);
      const digits: string[] = [];
      for (let i = 0; i < positions.length; i++) {
        const eligible = pool.filter((number) => choice.mode !== 'decode' || reverseIsUnambiguous(data, number, positions[i]));
        if (!eligible.length) break;
        const number = i === choice.positions[0] ? choice.number :
          ([...eligible].sort((a, b) => Number(used.has(a)) - Number(used.has(b)) ||
            (counts.get(`${choice.mode}:${a}`) ?? 0) - (counts.get(`${choice.mode}:${b}`) ?? 0))[0]);
        used.add(number);
        digits.push(number);
      }
      if (digits.length === positions.length) return numericChallenge(data, digits.join(''), choice.mode);
    }
  }
  const available = recallKeys.filter((key) => !last.has(key));
  const key = (available.length ? available : recallKeys).sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))[0];
  return key ? nextQuestion(data, { ...defaults, types: recalls }, [], new Date(), pool, Math.random, new Set([key])) : undefined;
}

export function chapterProgress(data: PaoData, digit: string) {
  const chapter = chapterNumbers(digit);
  const states = chapter.map((number) => mastery(data, number));
  const created = states.filter((state) => state !== 'empty').length;
  const remembered = states.filter((state) => ['memorized', 'automatic', 'operational'].includes(state)).length;
  const automatic = states.filter((state) => state === 'automatic' || state === 'operational').length;
  const operational = states.filter((state) => state === 'operational').length;
  const answers = evidence(data, 'chapter', digit, chapter);
  const reliable = (numbers: string[], answers: TrialAnswer[], fast = false) => numbers.every((key) => {
    const samples = answers.filter((answer) => answer.covered.includes(key)).slice(-3);
    return samples.length > 0 && samples.filter((answer) => answer.success && (!fast || answer.ms <= data.preferences.fastSeconds * 1000)).length / samples.length >= .8;
  });
  const direct = chapter.flatMap((number) => fields.map((field) => `${number}:${field}:forward`));
  const both = [...direct, ...chapter.flatMap((number) => fields.map((field) => `${number}:${field}:reverse`))];
  const bronze = remembered === 10 && reliable(direct, answers);
  const dates = new Map<string, Set<string>>();
  const mark = (key: string, at: string) => {
    const day = localDay(new Date(at));
    const days = dates.get(key) ?? new Set<string>();
    days.add(day);
    dates.set(key, days);
  };
  for (const review of data.reviews) if (!review.obsolete && !review.practice && review.rating >= 2 && review.direction === 'reverse') {
    mark(cueKey(review), review.at);
  }
  for (const answer of answers) if (answer.success) for (const key of answer.covered) if (key.endsWith(':reverse')) mark(key, answer.at);
  const silver = bronze && reliable(both, answers) && both.filter((key) => key.endsWith(':reverse'))
    .every((key) => (dates.get(key)?.size ?? 0) >= 2);
  const gold = silver && operational === 10 && reliable(both, answers, true) &&
    reliable(chapter.flatMap((n) => [`encode:${n}`, `decode:${n}`]), answers);
  return { created, remembered, automatic, operational, grade: gold ? 'Or' : silver ? 'Argent' : bronze ? 'Bronze' : null,
    covered: both.filter((key) => answers.some((answer) => answer.covered.includes(key))).length };
}

export function finalProgress(data: PaoData) {
  const answers = evidence(data, 'final', 'all', numbers);
  const covered = new Map<string, TrialAnswer[]>();
  for (const answer of answers) for (const key of answer.covered) {
    const events = covered.get(key) ?? [];
    events.push(answer);
    covered.set(key, events);
  }
  const reliable = (key: string, speed = false) => {
    const recent = covered.get(key)?.slice(-3) ?? [];
    return !!recent.length && recent.filter((answer) => answer.success &&
      (!speed || answer.ms <= data.preferences.fastSeconds * 1000)).length / recent.length >= .8;
  };
  const passed = numbers.filter((number) => fields.every((field) =>
    ['forward', 'reverse'].every((direction) => reliable(`${number}:${field}:${direction}`, true))) &&
    ['encode', 'decode', 'sequence'].every((mode) => reliable(`${mode}:${number}`))).length;
  const operational = numbers.filter((number) => mastery(data, number) === 'operational').length;
  return { passed, operational, victory: passed === 100 && operational === 100 };
}

export function achievementLabels(data: PaoData, now = new Date()) {
  const chapters = [...'0123456789'].map((digit) => chapterProgress(data, digit));
  const calendar = habitCalendar(data, now);
  const labels: string[] = [];
  for (const [field, label] of [['created', 'créée'], ['remembered', 'mémorisée'], ['automatic', 'automatisée']] as const) {
    if (chapters.some((chapter) => chapter[field] === 10)) labels.push(`Première dizaine ${label}`);
    if (chapters.every((chapter) => chapter[field] === 10)) labels.push(`Collection ${label}`);
  }
  if (calendar.active.size >= 7) labels.push('7 jours de pratique');
  if (calendar.active.size >= 30) labels.push('30 jours de pratique');
  if (finalProgress(data).victory) labels.push('Examen final réussi');
  return labels;
}

export function weakNumbers(data: PaoData) {
  return numbers.filter((number) => complete(data.entries[number])).map((number) => {
    const reviews = data.reviews.filter((review) => review.number === number && !review.obsolete).slice(-12);
    const mistakes = reviews.filter((review) => review.rating === 1).length;
    const slow = reviews.filter((review) => review.rating === 2 || review.ms > data.preferences.fastSeconds * 1000).length;
    const lapses = Object.entries(data.cards).filter(([key]) => key.startsWith(`${number}:`)).reduce((sum, [, card]) => sum + card.lapses, 0);
    const ambiguous = fields.filter((field) => !reverseIsUnambiguous(data, number, field)).length;
    const mastered = ['automatic', 'operational'].includes(mastery(data, number));
    return { number, weight: 4 * mistakes + 2 * slow + lapses + 2 * ambiguous + Number(!mastered) };
  }).filter(({ weight }) => weight > 0).sort((a, b) => b.weight - a.weight || a.number.localeCompare(b.number)).slice(0, 10)
    .map(({ number }) => number);
}

export function personalRecords(results: ChallengeResult[]) {
  const best = new Map<string, ChallengeResult>();
  const scores = (event: ChallengeResult) => event.answers.filter((answer) => answer.success).length;
  for (const result of results) {
    if (result.kind === 'chapter' || result.kind === 'final' || !result.answers.length ||
        (result.kind === 'speed' && result.ms < 60000) ||
        (result.kind === 'perfect' && result.answers.at(-1)?.success) ||
        (result.kind === 'memory' && !result.answers[0].success)) continue;
    const old = best.get(result.rules);
    if (!old || scores(result) > scores(old) || (scores(result) === scores(old) &&
      (result.kind === 'memory' ? (result.answers[0].memoryMs ?? Infinity) < (old.answers[0].memoryMs ?? Infinity)
        : scores(result) / result.answers.length > scores(old) / old.answers.length))) best.set(result.rules, result);
  }
  return [...best.values()];
}
