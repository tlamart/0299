import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/db/migrations.ts';
import { decodeBackup, encodeBackup } from '../src/pao/backup.ts';
import { mastery, saveEntry } from '../src/pao/collection.ts';
import { defaults, encountered, feedbackEnabled, nextQuestion, recordAnswer, trainingOptions, upgradeData } from '../src/pao/training.ts';
import { emptyData } from '../src/pao/types.ts';

const now = new Date('2026-12-01T10:00:00Z');
const ids = Array.from({ length: 10 }, (_, index) => `0${index}`);
function ten() {
  return ids.reduce((data, number) => saveEntry(data, number, {
    person: `Personne ${number}`, action: `Action ${number}`, object: `Objet ${number}`, note: 'À conserver',
  }), emptyData());
}

test('les dix associations sont accessibles avant introduction et malgré les échéances', () => {
  let data = ten();
  const options = { ...defaults, duration: 0, types: ['reverse-person'] };
  const history = [];
  for (let index = 0; index < 15; index++) {
    const at = new Date(+now + index * 60_000);
    const question = nextQuestion(data, options, history, at, undefined, () => 0);
    assert.equal(question.type, 'reverse-person');
    const number = question.cues[0].number;
    const newNumbers = encountered(data).has(number) ? [] : [number];
    data = recordAnswer(data, question, 1, 1500, at);
    history.push({ question, rating: 1, newNumbers, ms: 1500 });
  }
  assert.deepEqual([...encountered(data)].sort(), ids);
  assert.equal(data.reviews.length, 15);
  assert.equal(data.attempts.length, 0);
  assert.equal(trainingOptions({ duration: 0 }).duration, 0);
});

test('la correction revient après plusieurs questions et un seul rappel immédiat atteint FSRS', () => {
  const options = { ...defaults, types: ['forward-person'] };
  let data = ten();
  const history = [];
  const first = nextQuestion(data, options, history, now, undefined, () => 0);
  data = recordAnswer(data, first, 1, 1300, now);
  const card = data.cards[first.key];
  const early = recordAnswer(data, first, 2, 2200, new Date(+now + 10_000));
  assert.deepEqual(early.cards[first.key], card);
  assert.equal(early.reviews.at(-1).practice, true);
  assert.equal(early.reviews.at(-1).rating, 2);
  assert.equal(mastery(early, first.cues[0].number), 'learning');
  history.push({ question: first, rating: 1, ms: 1300, newNumbers: ['00'] });
  for (let index = 1; index < 10; index++) {
    const question = nextQuestion(data, options, history, now, undefined, () => 0);
    assert.notEqual(question.key, first.key);
    history.push({ question, rating: 3, ms: 1000, newNumbers: [] });
  }
  const retried = nextQuestion(data, options, history, now, undefined, () => 0);
  assert.equal(retried.key, first.key);
  assert.equal(recordAnswer(data, first, 3, 1000, new Date(card.due)).cards[first.key].reps, card.reps + 1);
});

test('périmètre, genres, doublons et absence d’association valide', () => {
  let data = ten();
  data = saveEntry(data, '01', { ...data.entries['01'], person: ' personne 00 ' });
  data = saveEntry(data, '02', { ...data.entries['02'], action: '' });
  assert.equal(nextQuestion(data, { ...defaults, types: ['reverse-person'] }, [], now, ['00']), undefined);
  assert.equal(nextQuestion(data, defaults, [], now, ['02']), undefined);
  const question = nextQuestion(data, { ...defaults, types: ['encode'], novelty: 'reviews' }, [], now, ['09']);
  assert.equal(question.prompt, '090909');
  assert.equal(Object.keys(recordAnswer(data, question, 3, 2000, now).cards).length, 0);
  const sequence = nextQuestion(data, { ...defaults, types: ['sequence'], novelty: 'adaptive', limit: 1 }, [], now);
  assert.equal(new Set(sequence.cues.map((cue) => cue.number)).size, 1);
  assert.equal(defaults.types.includes('recognition'), false);
  const quiz = nextQuestion(data, { ...defaults, types: ['recognition'] }, [], now, ['03']);
  assert.equal(new Set(quiz.choices).size, quiz.level);
});

test('payload SQLite 1.0.0, sauvegarde v1 et nouveau format additif', () => {
  const db = new DatabaseSync(':memory:');
  const interfaceDb = { execSync: (sql) => db.exec(sql), getFirstSync: (sql) => db.prepare(sql).get() };
  migrate(interfaceDb);
  const initial = ten();
  const question = nextQuestion(initial, defaults, [], now, ['00']);
  const old = recordAnswer(initial, question, 3, 1500, now);
  db.prepare('UPDATE pao_state SET payload = ? WHERE id = 1').run(JSON.stringify(old));
  db.exec('UPDATE installation_check SET value = 17 WHERE id = 1');
  migrate(interfaceDb);
  const restored = upgradeData(JSON.parse(db.prepare('SELECT payload FROM pao_state').get().payload));
  for (const key of ['entries', 'cards', 'reviews', 'attempts']) assert.deepEqual(restored[key], JSON.parse(JSON.stringify(old[key])));
  assert.equal(db.prepare('SELECT value FROM installation_check').get().value, 17);
  assert.equal(decodeBackup(encodeBackup(old, 17)).data.preferences.training, undefined);
  restored.preferences.training = trainingOptions({ duration: 0, motion: false, vibration: false, theme: 'dark' });
  assert.deepEqual(decodeBackup(encodeBackup(restored, 17)).data, restored);
  db.close();
});


test('les préférences neutralisent les effets et la réduction système neutralise les animations', () => {
  assert.deepEqual(feedbackEnabled(defaults, true), { motion: false, vibration: true });
  assert.deepEqual(feedbackEnabled(trainingOptions({ motion: false, vibration: false }), false),
    { motion: false, vibration: false });
});


test('une réponse identifiée ne peut être enregistrée deux fois', () => {
  const data = ten();
  const question = nextQuestion(data, { ...defaults, types: ['reverse-action'] }, [], now, ['09']);
  const result = recordAnswer(data, question, 2, 1200, now, 'session:question');
  assert.equal(result.reviews.length, 1);
  assert.equal(result.attempts.length, 0);
  assert.equal(result.cards[question.key].reps, 1);
  assert.equal(recordAnswer(result, question, 2, 1200, now, 'session:question'), result);
  const quiz = nextQuestion(data, { ...defaults, types: ['recognition'] }, [], now, ['09']);
  const guessed = recordAnswer(data, quiz, 3, 1200, now, 'session:quiz');
  assert.equal(guessed.attempts.length, 1);
  assert.deepEqual(guessed.cards, {});
  assert.equal(recordAnswer(guessed, quiz, 3, 1200, now, 'session:quiz'), guessed);
});
