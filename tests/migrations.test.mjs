import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { migrate } from '../src/db/migrations.ts';

function openTestDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    sqlite,
    database: {
      execSync: (sql) => sqlite.exec(sql),
      getFirstSync: (sql) => sqlite.prepare(sql).get() ?? null,
    },
  };
}

test('la migration crée une valeur, puis conserve les écritures au redémarrage', () => {
  const { sqlite, database } = openTestDatabase();
  migrate(database);
  assert.equal(sqlite.prepare('PRAGMA user_version').get()?.user_version, 1);
  assert.equal(sqlite.prepare('SELECT value FROM installation_check').get()?.value, 0);
  sqlite.exec('UPDATE installation_check SET value = 7');
  migrate(database);
  assert.equal(sqlite.prepare('SELECT value FROM installation_check').get()?.value, 7);
  sqlite.close();
});

test('la migration refuse une version de schéma plus récente et laisse les données intactes', () => {
  const { sqlite, database } = openTestDatabase();
  migrate(database);
  sqlite.exec('UPDATE installation_check SET value = 8; PRAGMA user_version = 2');
  assert.throws(() => migrate(database), /version plus récente/);
  assert.equal(sqlite.prepare('SELECT value FROM installation_check').get()?.value, 8);
  assert.equal(sqlite.prepare('PRAGMA user_version').get()?.user_version, 2);
  sqlite.close();
});
