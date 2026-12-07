import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { migrate } from '../src/db/migrations.ts';

function openTestDatabase(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  return {
    sqlite,
    database: {
      execSync: (sql) => sqlite.exec(sql),
      getFirstSync: (sql) => sqlite.prepare(sql).get() ?? null,
    },
  };
}

test('la migration crée le compteur et conserve une valeur après réouverture', (context) => {
  const directory = mkdtempSync(join(tmpdir(), 'pao-sqlite-'));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'pao.db');
  const first = openTestDatabase(path);
  try {
    migrate(first.database);
    assert.equal(first.sqlite.prepare('PRAGMA user_version').get()?.user_version, 2);
    assert.equal(first.sqlite.prepare('SELECT value FROM installation_check').get()?.value, 0);
    first.sqlite.exec('UPDATE installation_check SET value = 7');
  } finally {
    first.sqlite.close();
  }

  const reopened = openTestDatabase(path);
  try {
    migrate(reopened.database);
    assert.equal(reopened.sqlite.prepare('SELECT value FROM installation_check').get()?.value, 7);
  } finally {
    reopened.sqlite.close();
  }
});

test('la migration refuse une version de schéma plus récente et laisse les données intactes', () => {
  const { sqlite, database } = openTestDatabase();
  migrate(database);
  sqlite.exec('UPDATE installation_check SET value = 8; PRAGMA user_version = 99');
  assert.throws(() => migrate(database), /version plus récente/);
  assert.equal(sqlite.prepare('SELECT value FROM installation_check').get()?.value, 8);
  assert.equal(sqlite.prepare('PRAGMA user_version').get()?.user_version, 99);
  sqlite.close();
});


test('le passage du lot 0 au schéma suivant préserve le compteur et initialise PAO', () => {
  const { sqlite, database } = openTestDatabase();
  sqlite.exec(`CREATE TABLE installation_check (id INTEGER PRIMARY KEY, value INTEGER);
    INSERT INTO installation_check VALUES (1, 23); PRAGMA user_version = 1;`);
  migrate(database);
  assert.equal(sqlite.prepare('SELECT value FROM installation_check').get()?.value, 23);
  const saved = JSON.parse(sqlite.prepare('SELECT payload FROM pao_state').get().payload);
  assert.deepEqual(saved.entries, {});
  sqlite.exec(`UPDATE pao_state SET payload = json_set(payload, '$.entries."00".person', 'Zeus')`);
  migrate(database);
  const reopened = JSON.parse(sqlite.prepare('SELECT payload FROM pao_state').get().payload);
  assert.equal(reopened.entries['00'].person, 'Zeus');
  sqlite.close();
});
