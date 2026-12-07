import { mastery, normalizeCue } from './collection.ts';
import { complete, fields, numbers, type Cue, type Mode, type PaoData } from './types.ts';

export const modeLabels: Record<Mode, string> = {
  direct: 'Rappel direct', inverse: 'Rappel inverse', chrono: 'Rappel chronométré',
  recognition: 'Reconnaissance', encode: 'Encoder une scène', decode: 'Décoder une scène',
  sequence: 'Mémoriser une suite',
};

export function numberCues(input: string): Cue[] {
  if (!/^(?:\d{6})+$/.test(input)) throw new Error('Utilise des groupes complets de six chiffres.');
  return (input.match(/\d{2}/g) ?? []).map((number, index) => ({
    number, field: fields[index % fields.length], direction: 'forward',
  }));
}

export function sceneFor(data: PaoData, sequence: string): string[] {
  return numberCues(sequence).map(({ number, field }) => {
    const value = data.entries[number]?.[field]?.trim();
    if (!value) throw new Error(`Association ${number} incomplète.`);
    return value;
  });
}

export function decodeScene(data: PaoData, scene: string[]) {
  if (scene.length === 0 || scene.length % 3 !== 0) return null;
  const decoded = scene.map((value, index) => {
    const field = fields[index % 3];
    const matches = numbers.filter((number) =>
      complete(data.entries[number]) && normalizeCue(data.entries[number][field]) === normalizeCue(value));
    return matches.length === 1 ? matches[0] : null;
  });
  return decoded.includes(null) ? null : decoded.join('');
}

export type Challenge = {
  mode: Mode; level: number; prompt: string; answer: string; cues: Cue[];
  choices?: string[]; scene?: string[];
};

export function exercise(data: PaoData, mode: Mode, level = 1, random = Math.random): Challenge | null {
  const ready = numbers.filter((number) => complete(data.entries[number]));
  const sameCue = (left: string, right: string, field: typeof fields[number]) =>
    normalizeCue(data.entries[left][field]) === normalizeCue(data.entries[right][field]);
  if (!ready.length) return null;
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  if (mode === 'encode' || mode === 'decode' || mode === 'sequence') {
    const known = ready.filter((number) => ['memorized', 'automatic', 'operational'].includes(mastery(data, number)));
    if (known.length < 3) return null;
    const unambiguous = (field: typeof fields[number]) => known.filter((number) =>
      mode === 'encode' || ready.filter((other) => sameCue(other, number, field)).length === 1);
    const pools = fields.map(unambiguous);
    if (pools.some((pool) => !pool.length)) return null;
    const count = mode === 'sequence' ? Math.min(3, Math.max(level, 1)) : 1;
    const sequence = Array.from({ length: count }, () => pools.map(pick).join('')).join('');
    const scene = sceneFor(data, sequence);
    return {
      mode, level: count, cues: numberCues(sequence), scene,
      prompt: mode === 'decode' ? scene.join(' · ') : sequence.replace(/(.{6})(?=.)/g, '$1 '),
      answer: mode === 'encode' ? scene.join(' · ') : sequence,
    };
  }
  const number = pick(ready);
  const usableFields = mode === 'recognition' ? fields.filter((field) =>
    ready.some((other) => !sameCue(other, number, field))) : [...fields];
  if (!usableFields.length) return null;
  const field = pick(usableFields);
  const answer = data.entries[number][field];
  const matching = ready.filter((other) => sameCue(other, number, field));
  if (mode === 'inverse' && matching.length !== 1) {
    const options = ready.flatMap((id) => fields.filter((item) =>
      ready.filter((other) => sameCue(other, id, item)).length === 1)
      .map((item) => ({ number: id, field: item, direction: 'reverse' as const })));
    if (!options.length) return null;
    const cue = pick(options);
    return { mode, level: 1, prompt: data.entries[cue.number][cue.field], answer: cue.number, cues: [cue] };
  }
  const cue: Cue = { number, field, direction: mode === 'inverse' ? 'reverse' : 'forward' };
  let choices: string[] | undefined;
  if (mode === 'recognition') {
    const choicesByValue = new Map(ready.map((other) => {
      const value = data.entries[other][field];
      return [normalizeCue(value), value];
    }));
    choicesByValue.delete(normalizeCue(answer));
    const pool = [...choicesByValue.values()];
    choices = [answer];
    while (choices.length < 4 && pool.length) choices.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    for (let index = choices.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [choices[index], choices[other]] = [choices[other], choices[index]];
    }
  }
  return { mode, level: choices?.length ?? 1, prompt: mode === 'inverse' ? answer : number,
    answer: mode === 'inverse' ? number : answer, cues: [cue], choices };
}
