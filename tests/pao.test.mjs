import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { emptyData, fields, cueKey } from '../src/pao/types.ts';
import { decodeScene, exercise, numberCues, sceneFor } from '../src/pao/exercises.ts';
import { duplicates, mastery, saveEntry } from '../src/pao/collection.ts';
import { introduce, planSession, reviewCard } from '../src/pao/schedule.ts';
import { decodeBackup, encodeBackup } from '../src/pao/backup.ts';
import { summaries } from '../src/pao/statistics.ts';

const now = new Date('2026-04-04T10:00:00.000Z');
const elapsed = (days) => new Date(+now + days * 86_400_000);
const sample = { person: 'Zeus', action: 'foudroie', object: 'un éclair', note: '' };
const populated = () => {
  let data = saveEntry(emptyData(), '00', sample);
  data = saveEntry(data, '01', { person: 'Zod', action: 'lance', object: 'un cristal', note: '' });
  return saveEntry(data, '02', { person: 'Nezha', action: 'tourne', object: 'un cerceau', note: '' });
};
const makeReview = (number, field, direction = 'forward') => ({ number, field, direction });

test('encode les paires dans l’ordre PAO et préserve les zéros', () => {
  const data = populated();
  const scene = sceneFor(data, '000102020100');
  assert.deepEqual(scene, ['Zeus', 'lance', 'un cerceau', 'Nezha', 'lance', 'un éclair']);
  assert.equal(decodeScene(data, scene), '000102020100');
  assert.throws(() => numberCues('00010'), /groupes complets/);
  const ambiguous = saveEntry(data, '01', { ...data.entries['01'], person: 'Zeus' });
  assert.equal(decodeScene(ambiguous, scene), null);
  assert.equal(decodeScene(data, []), null);
});

test('la création avance depuis 00 et les rappels deviennent indépendamment dus', () => {
  const first = planSession(populated(), now);
  assert.equal(first.next, '00');
  let data = introduce(populated(), '00', now);
  const plan = planSession(data, now);
  assert.equal(plan.due.length, 3);
  assert.equal(plan.next, '01');
  const person = makeReview('00', 'person');
  data = reviewCard(data, person, 3, 2200, now);
  assert.ok(Date.parse(data.cards[cueKey(person)].due) > +now);
  assert.equal(planSession(data, now).due.length, 2);
  data = reviewCard(data, person, 3, 2100, elapsed(1));
  assert.ok(planSession(data, elapsed(1)).due.some((cue) => cue.direction === 'reverse' && cue.field === 'person'));
  assert.equal(planSession(data, elapsed(10)).resume, true);
  assert.equal(planSession(data, elapsed(10)).newCount, 0);
});

test('le plan respecte la limite quotidienne et le budget de la session', () => {
  const start = populated();
  const data = { ...start, preferences: { ...start.preferences, minutes: 1, newPerDay: 0 } };
  assert.equal(planSession(data, now).next, undefined);
  const busy = ['00', '01', '02'].reduce((current, number) => introduce(current, number, now), data);
  const plan = planSession(busy, now);
  assert.equal(plan.due.length, 9);
  assert.ok(plan.queue.length < plan.due.length);
});

test('une modification conserve les scores historiques et réinitialise seulement la carte concernée', () => {
  let data = introduce(populated(), '00', now);
  const direct = makeReview('00', 'person');
  const inverse = makeReview('00', 'person', 'reverse');
  const action = makeReview('00', 'action');
  for (const cue of [direct, inverse, action]) data = reviewCard(data, cue, 4, 2000, now);
  const changed = saveEntry(data, '00', { ...sample, person: '  Zód  ' });
  assert.deepEqual(duplicates(changed, '00', changed.entries['00'], 'person'), ['01']);
  assert.equal(changed.cards[cueKey(direct)], undefined);
  assert.equal(changed.cards[cueKey(inverse)], undefined);
  assert.equal(changed.cards[cueKey(action)], data.cards[cueKey(action)]);
  assert.equal(changed.reviews.length, 3);
  assert.equal(changed.reviews.filter((review) => review.obsolete).length, 2);
  assert.equal(changed.entries['00'].introduced, now.toISOString());
});

function learned() {
  let data = populated();
  for (const number of ['00', '01', '02']) {
    data = introduce(data, number, now);
    for (const field of fields) {
      data = reviewCard(data, makeReview(number, field), 4, 1500, now);
      data = reviewCard(data, makeReview(number, field), 4, 1500, elapsed(7));
    }
  }
  return data;
}

test('la maîtrise exige le rappel, la rapidité puis des combinaisons par rôle', () => {
  const data = learned();
  assert.equal(mastery(data, '00'), 'automatic');
  const slower = { ...data, preferences: { ...data.preferences, fastSeconds: 1 } };
  assert.equal(mastery(slower, '00'), 'memorized');
  assert.equal(exercise(populated(), 'encode'), null);
  assert.equal(exercise(data, 'sequence', 3, () => 0).answer.length, 18);
  const trained = { ...data, attempts: [{
    at: now.toISOString(), correct: true, mode: 'encode', level: 1, ms: 3100, cues: numberCues('000000'),
  }] };
  assert.equal(mastery(trained, '00'), 'operational');
  assert.equal(mastery(trained, '01'), 'automatic');
  assert.equal(summaries(trained, now).exercises[0].record, 3100);
});

test('la sauvegarde versionnée restaure les données FSRS et refuse les données non valides', () => {
  const first = learned();
  const data = saveEntry(first, '00', { ...first.entries['00'], person: '' });
  const json = encodeBackup(data, 7, now);
  assert.deepEqual(decodeBackup(json), { data: JSON.parse(JSON.stringify(data)), installation: 7 });
  const invalidPreference = { ...data, preferences: { ...data.preferences, newPerDay: 11 } };
  assert.throws(() => decodeBackup(encodeBackup(invalidPreference, 0, now)), /sauvegarde/);
  assert.throws(() => decodeBackup(json.replace('"version":1', '"version":42')), /sauvegarde/);
  assert.throws(() => decodeBackup('{'), /sauvegarde/);
  const card = Object.values(first.cards)[0];
  const invalidCard = { ...data, cards: { ...data.cards, '99:action:forward': card } };
  assert.throws(() => decodeBackup(encodeBackup(invalidCard, 0, now)), /sauvegarde/);
});

test('la banque française explique chaque idée intuitive et vérifie les sons du système majeur', () => {
  const bank = JSON.parse(readFileSync(new URL('../src/pao/suggestions.fr.json', import.meta.url), 'utf8'));
  const sounds = [['s','z'], ['t','d'], ['n','gn'], ['m'], ['r'], ['l'], ['ch','j','g doux'], ['k','q','g'], ['f','v'], ['p','b']];
  assert.equal(Object.keys(bank).length, 100);
  for (let index = 0; index < 100; index++) {
    const number = String(index).padStart(2, '0');
    assert.ok(Array.isArray(bank[number]), `${number} doit avoir une liste, même vide`);
    for (const item of bank[number]) {
      if (item.kind === 'intuitive') {
        assert.ok(item.explanation?.trim(), `${number} · ${item.person} doit expliquer le lien avec le nombre`);
        continue;
      }
      assert.equal(item.kind, 'major');
      const pair = item.pronunciation.split(' · ')[1].split('-');
      assert.deepEqual(pair.map((sound) => sounds.findIndex((group) => group.includes(sound))), [...number].map(Number));
    }
  }
  assert.ok(bank['00'].every((item) => item.person !== 'Indiana Jones'));
  assert.ok(bank['07'].some((item) => item.kind === 'intuitive' && item.person === 'Kylian Mbappé'));
});

test('la reconnaissance propose des réponses distinctes et un nombre de choix comparable', () => {
  let data = populated();
  data = saveEntry(data, '01', { ...data.entries['01'], person: 'Zéus' });
  data = saveEntry(data, '02', { ...data.entries['02'], person: ' zeus ' });
  const result = exercise(data, 'recognition', 1, () => 0);
  assert.notEqual(result.cues[0].field, 'person');
  assert.equal(result.choices.length, result.level);
  assert.ok(result.choices.includes(result.answer));
});

test('la reprise dure plusieurs jours même après trente rappels le premier jour', () => {
  const cue = makeReview('00', 'person');
  const data = reviewCard(populated(), cue, 4, 2000, now);
  const recent = Array.from({ length: 31 }, () => ({
    ...cue, at: elapsed(9).toISOString(), rating: 4, ms: 2000,
  }));
  assert.equal(planSession({ ...data, reviews: [...data.reviews, ...recent] }, elapsed(9)).resume, true);
});
