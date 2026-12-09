import { createEmptyCard, fsrs } from 'ts-fsrs';
import { fields, type PaoData, type ScheduledCard } from './types.ts';

export type SceneReview = { at: string; correct: boolean; ms: number; version: number };
export type PersonalScene = {
  id: string; title: string; original: string; digits: string; format: string; note: string;
  descriptions: string[]; snapshot: (string | null)[]; version: number; card?: ScheduledCard; reviews: SceneReview[];
};
export type SceneDraft = Pick<PersonalScene, 'title' | 'original' | 'format' | 'note' | 'descriptions'>;

const scheduler = fsrs();
export function parseSceneNumber(value: string) {
  const match = /^([+−-]?[0-9][0-9 ./,():‐-]*)(?:[ \u00a0]*[°%\p{L}][\p{L}%°²³/ .-]*)?$/u.exec(value.trim());
  const digits = match?.[1].replace(/[^0-9]/g, '');
  return digits && digits.length <= 120 ? digits : undefined;
}

export function sceneAnswer(value: string) {
  const text = value.trim();
  return /^[+−-]?[0-9][0-9 ./,():‐-]*$/.test(text) ? text.replace(/[^0-9]/g, '') : undefined;
}

export const sceneNumberSign = (value: string) => /^[−-]/.test(value.trim()) ? '-' : '';
export const sceneMatches = (scene: PersonalScene, input: string) =>
  sceneAnswer(input) === scene.digits && sceneNumberSign(scene.original) === sceneNumberSign(input);

export function sceneParts(digits: string) {
  return (digits.match(/.{1,2}/g) ?? []).map((pair, index) => ({
    pair, number: pair.padEnd(2, '0'), field: fields[index % 3], group: Math.floor(index / 3), padded: pair.length === 1,
  }));
}
function currentParts(data: PaoData, digits: string) {
  return sceneParts(digits).map(({ number, field }) => data.entries[number]?.[field]?.trim() || null);
}

export function sceneState(data: PaoData, scene: PersonalScene) {
  const current = currentParts(data, scene.digits);
  const missing = sceneParts(scene.digits).filter((_, index) => current[index] === null);
  const changed = current.flatMap((item, index) => scene.snapshot[index] !== null && scene.snapshot[index] !== item ? [index] : []);
  const reviews = scene.reviews.filter((review) => review.version === scene.version);
  const recent = reviews.at(-1);
  const memorized = recent?.correct && reviews.some((review) =>
    review.correct && Date.parse(recent.at) - Date.parse(review.at) >= 20 * 3600000);
  return { current, missing, changed,
    status: missing.length || changed.length ? 'construction' : memorized ? 'memorized' : recent ? 'learning' : 'ready' } as const;
}

export function saveScene(data: PaoData, id: string, draft: SceneDraft, confirmChange = false): PaoData {
  const title = draft.title.trim();
  const original = draft.original.trim();
  const digits = parseSceneNumber(original);
  if (!title || !digits || title.length > 100 || original.length > 260 || draft.format.length > 60 || draft.note.length > 1000) {
    throw new Error('Renseigne un titre et une suite numérique de 1 à 120 chiffres.');
  }
  const old = data.scenes?.find((scene) => scene.id === id);
  const changedNumber = !!old && (old.digits !== digits || sceneNumberSign(old.original) !== sceneNumberSign(original));
  if (changedNumber && !confirmChange) throw new Error('Confirme le changement de suite.');
  const snapshot = old && !changedNumber ? old.snapshot : currentParts(data, digits);
  const scene: PersonalScene = { id, title, original, digits, format: draft.format.trim(), note: draft.note.trim(),
    descriptions: Array.from({ length: Math.ceil(digits.length / 6) }, (_, index) => draft.descriptions[index]?.trim().slice(0, 500) ?? ''),
    snapshot, version: (old?.version ?? 0) + (!old || changedNumber ? 1 : 0), reviews: old?.reviews ?? [],
    ...(old?.card && !changedNumber ? { card: old.card } : {}) };
  return { ...data, scenes: old ? data.scenes!.map((item) => item.id === id ? scene : item) : [...(data.scenes ?? []), scene] };
}

export function fillSceneDependencies(data: PaoData, number: string): PaoData {
  if (!data.scenes?.length) return data;
  return { ...data, scenes: data.scenes.map((scene) => {
    const parts = sceneParts(scene.digits);
    if (!parts.some((part, index) => part.number === number && scene.snapshot[index] === null && data.entries[number]?.[part.field])) return scene;
    return { ...scene, snapshot: scene.snapshot.map((value, index) =>
      value ?? (parts[index].number === number ? data.entries[number][parts[index].field] || null : null)) };
  }) };
}

export function refreshScene(data: PaoData, id: string): PaoData {
  return { ...data, scenes: data.scenes?.map((scene) => {
    if (scene.id !== id) return scene;
    const state = sceneState(data, scene);
    if (state.missing.length || !state.changed.length) return scene;
    const { card: _, ...previous } = scene;
    return { ...previous, snapshot: state.current, version: scene.version + 1 };
  }) };
}

export function reviewScene(data: PaoData, id: string, input: string, ms: number, now: Date): PaoData {
  const scene = data.scenes?.find((item) => item.id === id);
  if (!scene || sceneState(data, scene).status === 'construction') throw new Error('Cette scène doit d’abord être terminée.');
  const answer = sceneAnswer(input);
  if (!answer) throw new Error('Saisis une suite de chiffres.');
  const correct = sceneMatches(scene, input);
  const event = { at: now.toISOString(), correct, ms, version: scene.version };
  const reviewed: PersonalScene = { ...scene, reviews: [...scene.reviews, event] };
  if (!scene.card || Date.parse(scene.card.due) <= +now) {
    const card = scheduler.next(scene.card ?? createEmptyCard(now), now, correct ? 3 : 1).card;
    reviewed.card = { ...card, due: card.due.toISOString(), last_review: card.last_review?.toISOString() };
  }
  return { ...data, scenes: data.scenes!.map((item) => item.id === id ? reviewed : item) };
}

export function missingSceneNumbers(data: PaoData) {
  const priority = new Map<string, number>();
  for (const scene of data.scenes ?? []) for (const number of new Set(sceneState(data, scene).missing.map((part) => part.number))) {
    priority.set(number, (priority.get(number) ?? 0) + 1);
  }
  return [...priority].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
