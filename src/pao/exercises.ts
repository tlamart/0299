import { normalizeCue } from './collection.ts';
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
