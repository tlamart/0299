import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeBackup, encodeBackup } from '../src/pao/backup.ts';
import { chapterProgress, compatibleKey, coveredBy, evidenceVersions, examQuestion, finalProgress, memoryQuestion, personalRecords } from '../src/pao/challenges.ts';
import { saveEntry } from '../src/pao/collection.ts';
import { habitCalendar, reminderDates } from '../src/pao/habit.ts';
import { fillSceneDependencies, missingSceneNumbers, parseSceneNumber, refreshScene, reviewScene, saveScene, sceneParts, sceneState } from '../src/pao/scenes.ts';
import { emptyData, fields, localDay, numbers } from '../src/pao/types.ts';

const now = new Date(2026, 11, 9, 12);
const at = (date) => new Date(2026, 11, date, 10).toISOString();
const entry = (number) => ({ person: 'Personne ' + number, action: 'Action ' + number, object: 'Objet ' + number, note: '' });
const withEntries = (pool) => pool.reduce((data, n) => saveEntry(data, n, entry(n), now), emptyData());

test('un seul joker par semaine, journées protégées distinctes et ancien record après une pause', () => {
  const data = { ...emptyData(), reviews: [1, 3, 5].map((day) => ({
    at: at(day), number: '00', field: 'person', direction: 'forward', ms: 500, rating: 1,
  })) };
  const calendar = habitCalendar(data, now);
  assert.deepEqual([...calendar.protectedDays], [localDay(new Date(at(2)))]);
  assert.equal(calendar.active.size, 3);
  assert.equal(calendar.current, 0);
  assert.equal(calendar.record, 2);
  assert.equal(habitCalendar({ ...data, reviews: [] }, now).active.size, 0);
});

test('les rappels locaux ne programment pas une journée déjà active et gardent l’heure locale', () => {
  const data = { ...emptyData(), reviews: [{ at: at(9), number: '00', field: 'person', direction: 'forward', ms: 500, rating: 1 }] };
  data.preferences.habit = { enabled: true, hour: 19, minute: 5, routine: '', sound: false };
  const dates = reminderDates(data, now, 3);
  assert.deepEqual(dates.map((item) => [item.getDate(), item.getHours(), item.getMinutes()]), [[10, 19, 5], [11, 19, 5]]);
  assert.equal(reminderDates(emptyData(), now).length, 0);
});

test('scènes réversibles, parties impaires explicites, historique indépendant et instantanés', () => {
  assert.equal(parseSceneNumber('14/07/1789'), '14071789');
  assert.equal(parseSceneNumber('-00,5 °C'), '005');
  assert.equal(parseSceneNumber('attente'), undefined);
  assert.deepEqual(sceneParts('005').map(({ pair, number, field }) => [pair, number, field]), [['00', '00', 'person'], ['5', '50', 'action']]);
  let data = saveScene(withEntries(['00']), 's-test',
    { title: 'Température', original: '-00,5 °C', format: '°C', note: '', descriptions: ['Glace'] });
  assert.equal(sceneState(data, data.scenes[0]).status, 'construction');
  assert.deepEqual(missingSceneNumbers(data), [['50', 1]]);
  data = saveEntry(data, '50', entry('50'), now);
  assert.equal(sceneState(data, data.scenes[0]).status, 'ready');
  data = reviewScene(data, 's-test', '005', 1000, now);
  assert.equal(data.scenes[0].reviews.at(-1).correct, false);
  data = reviewScene(data, 's-test', '-005', 1000, new Date(+now + 61000));
  assert.equal(data.scenes[0].reviews.at(-1).correct, true);
  assert.deepEqual(data.cards, {});
  const snapshot = data.scenes[0].snapshot[0];
  data = saveEntry(data, '00', { ...entry('00'), person: 'Autre personne' }, now);
  assert.equal(data.scenes[0].snapshot[0], snapshot);
  assert.deepEqual(sceneState(data, data.scenes[0]).changed, [0]);
  assert.throws(() => reviewScene(data, 's-test', '-005', 1000, now), /terminée/);
  data = refreshScene(data, 's-test');
  assert.equal(data.scenes[0].card, undefined);
  assert.equal(data.scenes[0].reviews.length, 2);
  assert.deepEqual(data.scenes[0].descriptions, ['Glace']);
  assert.equal(fillSceneDependencies(data, '00').scenes[0].snapshot[0], 'Autre personne');
  assert.deepEqual(decodeBackup(encodeBackup(data, 7, now)).data.scenes, JSON.parse(JSON.stringify(data.scenes)));
});

test('les épreuves ne confondent pas couverture et maîtrise durable', () => {
  const pool = numbers.slice(0, 10);
  const data = withEntries(pool);
  const first = examQuestion(data, 'chapter', '0', pool, []);
  const answer = { key: first.key, covered: coveredBy(first), success: true, ms: 1000, at: now.toISOString() };
  const second = examQuestion(data, 'chapter', '0', pool, [answer]);
  assert.notEqual(first.key, second.key);
  data.challenges = [{ id: 'e-chapter', kind: 'chapter', at: now.toISOString(), scope: '0',
    rules: compatibleKey('chapter', '0', pool, 'mixed', 1, evidenceVersions(data, pool)), ms: 1000, answers: [answer] }];
  assert.equal(chapterProgress(data, '0').covered, 1);
  assert.equal(chapterProgress(data, '0').grade, null);
  assert.equal(finalProgress(data).victory, false);
  assert.equal(chapterProgress(saveEntry(data, '00', { ...entry('00'), person: 'Nouvelle' }, now), '0').covered, 0);
});

test('la restitution Arcade garde les zéros et les records restent par conditions', () => {
  const data = withEntries(['00']);
  assert.equal(memoryQuestion(data, ['00'], 2, () => 0).answer, '000000000000');
  const tested = (id, scope, ms, ok) => ({ id, kind: 'speed', scope, at: now.toISOString(), ms,
    rules: compatibleKey('speed', scope, ['00'], 'mixed', 1, 'a'),
    answers: [{ key: '00:person:forward', covered: ['00:person:forward'], success: ok, ms: 500, at: now.toISOString() }] });
  data.challenges = [tested('e-partiel', 'all', 30000, true), tested('e-plein', 'all', 60000, false), tested('e-autre', 'weak', 60000, true)];
  assert.deepEqual(personalRecords(data.challenges).map((run) => run.id), ['e-plein', 'e-autre']);
  const encoded = encodeBackup(data, 1, now);
  assert.deepEqual(decodeBackup(encoded).data.challenges, data.challenges);
  assert.throws(() => decodeBackup(encoded.replace('"covered":["00:person:forward"]', '"covered":["invalid"]')), /sauvegarde/);
});
