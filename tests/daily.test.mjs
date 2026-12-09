import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/db/migrations.ts';
import { decodeBackup, encodeBackup } from '../src/pao/backup.ts';
import { saveEntry } from '../src/pao/collection.ts';
import { advanceDaily, dailyPhase, nextDailyCreation, nextDailyQuestion, planDaily, summarizeDaily } from '../src/pao/daily.ts';
import { defaults, recordAnswer, upgradeData } from '../src/pao/training.ts';
import { emptyData, localDay, numbers } from '../src/pao/types.ts';

const today = new Date(2026, 11, 9, 12);
const yesterday = new Date(2026, 11, 8, 12);
const tomorrow = new Date(2026, 11, 10, 0, 1);
const day = localDay(today);
const sample = { person: 'Ada', action: 'trace', object: 'un cercle', note: '' };
const remember = (data, number, field = 'person', direction = 'forward', at = yesterday, id) => recordAnswer(data,
  { mode: direction === 'forward' ? 'direct' : 'inverse', level: 1, cues: [{ number, field, direction }] },
  3, 1250, at, id);

test('la création quotidienne compte uniquement la première complétion, même après une réédition', () => {
  let data = saveEntry(emptyData(), '00', { ...sample, person: '' }, yesterday);
  assert.equal(planDaily(data, day, today).goal, 3);
  assert.equal(nextDailyCreation(data), '00');
  assert.equal(planDaily(data, day, today).created, 0);
  data = saveEntry(data, '00', sample, today);
  const completedAt = data.entries['00'].completedAt;
  data = saveEntry(data, '00', { ...sample, object: '' }, today);
  data = saveEntry(data, '00', sample, tomorrow);
  assert.equal(data.entries['00'].completedAt, completedAt);
  assert.equal(planDaily(data, day, today).created, 1);
  assert.equal(planDaily(data, localDay(tomorrow), tomorrow).created, 0);
  assert.deepEqual(data.cards, {});
  assert.deepEqual(data.reviews, []);
  assert.equal(nextDailyCreation(data, '99'), '01');
  assert.equal(nextDailyCreation(data, '01'), '02');
});

test('la série reste proposée au-delà de l’objectif et s’arrête à la collection complète', () => {
  const full = numbers.reduce((current, number) => saveEntry(current, number, sample, today), emptyData());
  assert.equal(planDaily(full, day, today).created, 100);
  assert.equal(nextDailyCreation(full), undefined);
  const disabled = { ...emptyData(), preferences: { ...emptyData().preferences, newPerDay: 0 } };
  assert.deepEqual(planDaily(disabled, day, today), { study: [], dueCount: 0, created: 0, goal: 0, missing: '00' });
});

test('une étape peut être passée ou reprise sans doublon et le lendemain commence en révision', () => {
  let data = emptyData();
  data = advanceDaily(data, 'review', day, today);
  assert.equal(dailyPhase(data, day), 'create');
  assert.equal(advanceDaily(data, 'review', day, today), data);
  data = advanceDaily(data, 'create', day, today);
  assert.equal(dailyPhase(JSON.parse(JSON.stringify(data)), day), 'learn');
  assert.equal(advanceDaily(data, 'learn', day, tomorrow), data);
  data = advanceDaily(data, 'learn', day, today);
  assert.equal(dailyPhase(data, day), 'summary');
  assert.equal(dailyPhase(data, localDay(tomorrow)), 'review');
  assert.equal(advanceDaily(data, 'summary', day, today), data);
});

test('réviser respecte les cartes dues et l’apprentissage vise les complètes encore nouvelles', () => {
  let data = saveEntry(emptyData(), '00', sample, yesterday);
  data = remember(data, '00');
  const due = { ...data.cards['00:person:forward'], due: today.toISOString() };
  data = { ...data, cards: { ...data.cards, '00:person:forward': due } };
  data = saveEntry(data, '01', { ...sample, person: 'Bob' }, today);
  data = saveEntry(data, '02', { ...sample, action: '', person: 'Célia' }, today);
  const review = { phase: 'review', day };
  const learn = { phase: 'learn', day };
  assert.equal(planDaily(data, day, today).dueCount, 1);
  assert.deepEqual(planDaily(data, day, today).study, ['01']);
  const question = nextDailyQuestion(data, defaults, [], today, review);
  assert.equal(question.key, '00:person:forward');
  const answered = recordAnswer(data, question, 3, 1250, today, 'daily:review:0');
  assert.equal(nextDailyQuestion(answered, defaults, [], today, review), undefined);
  assert.equal(nextDailyQuestion(answered, defaults, [], today, review, true).cues[0].number, '00');
  const first = nextDailyQuestion(answered, defaults, [], today, learn, false, () => 0);
  const inverse = nextDailyQuestion(answered, defaults, [], today, learn, false, () => 0.99);
  assert.equal(first.key, '01:person:forward');
  assert.equal(inverse.key, '01:person:reverse');
  const learning = recordAnswer(answered, first, 3, 1250, today, 'daily:learn:0');
  assert.ok(learning.cards['01:person:forward']);
  assert.deepEqual(planDaily(learning, day, today).study, ['01']);
  assert.equal(recordAnswer(learning, first, 3, 1250, today, 'daily:learn:0'), learning);
  assert.deepEqual(summarizeDaily(learning, day), { recalls: 2, success: 2, worked: 2, recallMs: 2500, memorized: 0 });
});

test('la file quotidienne ignore un rappel inverse devenu ambigu sans effacer sa carte', () => {
  let data = remember(saveEntry(emptyData(), '00', sample, yesterday), '00', 'person', 'reverse');
  data = saveEntry(data, '01', sample, today);
  const key = '00:person:reverse';
  data = { ...data, cards: { ...data.cards, [key]: { ...data.cards[key], due: today.toISOString() } } };
  assert.equal(planDaily(data, day, today).dueCount, 0);
  assert.ok(data.cards[key]);
});

test('une base 1.2 et sa sauvegarde v1 peuvent être relues sans attribuer de date aux anciennes créations', () => {
  const raw = { ...emptyData(), entries: { '00': sample } };
  const sqlite = new DatabaseSync(':memory:');
  const db = { execSync: (sql) => sqlite.exec(sql), getFirstSync: (sql) => sqlite.prepare(sql).get() };
  migrate(db);
  sqlite.prepare('UPDATE pao_state SET payload = ? WHERE id = 1').run(JSON.stringify(raw));
  migrate(db);
  const old = upgradeData(JSON.parse(sqlite.prepare('SELECT payload FROM pao_state WHERE id = 1').get().payload));
  sqlite.close();
  assert.equal(old.entries['00'].completedAt, undefined);
  assert.deepEqual(planDaily(old, day, today).study, ['00']);
  assert.equal(planDaily(old, day, today).created, 0);
  const edited = saveEntry(saveEntry(old, '00', { ...sample, person: '' }, today), '00', sample, today);
  assert.equal(edited.entries['00'].completedAt, null);
  const v1 = JSON.stringify({ format: 'pao-0299', version: 1, savedAt: today.toISOString(), installation: 7, data: raw });
  assert.deepEqual(decodeBackup(v1), { data: raw, installation: 7 });
});

test('une sauvegarde v2 conserve l’étape, les créations et le bilan, et vérifie leurs champs', () => {
  const created = saveEntry(emptyData(), '07', sample, today);
  const data = advanceDaily(remember(created, '07', 'person', 'forward', today), 'review', day, today);
  const archive = encodeBackup(data, 7, today);
  assert.equal(JSON.parse(archive).version, 3);
  assert.deepEqual(decodeBackup(archive.replace('"version":3', '"version":2')).data, JSON.parse(JSON.stringify(data)));
  const restored = decodeBackup(archive);
  assert.deepEqual(restored, { data: JSON.parse(JSON.stringify(data)), installation: 7 });
  assert.deepEqual(summarizeDaily(restored.data, day), summarizeDaily(data, day));
  assert.throws(() => decodeBackup(archive.replace('"phase":"create"', '"phase":"bad"')), /sauvegarde/);
  assert.throws(() => decodeBackup(archive.replace(`"day":"${day}"`, '"day":"2026-02-31"')), /sauvegarde/);
  assert.throws(() => decodeBackup(archive.replace(`"completedAt":"${today.toISOString()}"`, '"completedAt":"hier"')), /sauvegarde/);
});

test('les QCM et les preuves devenues obsolètes ne retirent pas les associations de l’apprentissage', () => {
  let data = saveEntry(emptyData(), '07', sample, yesterday);
  const cue = { number: '07', field: 'person', direction: 'forward' };
  data = recordAnswer(data, { mode: 'recognition', cues: [cue], level: 2 }, 3, 300, yesterday);
  assert.deepEqual(planDaily(data, day, today).study, ['07']);
  data = remember(data, '07', 'person', 'forward', today);
  assert.deepEqual(planDaily(data, day, today).study, ['07']);
  assert.deepEqual(planDaily(data, localDay(tomorrow), tomorrow).study, []);
  data = saveEntry(data, '07', { ...sample, person: 'Basile' }, tomorrow);
  assert.deepEqual(planDaily(data, localDay(tomorrow), tomorrow).study, ['07']);
});
