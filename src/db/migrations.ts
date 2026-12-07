interface Database {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string): T | null;
}

const migrations = [
  `CREATE TABLE installation_check (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    value INTEGER NOT NULL DEFAULT 0 CHECK (value >= 0)
  );
  INSERT INTO installation_check (id) VALUES (1);`,
  `CREATE TABLE pao_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    payload TEXT NOT NULL CHECK (json_valid(payload))
  );
  INSERT INTO pao_state (id, payload) VALUES (1, '{"entries":{},"cards":{},"reviews":[],"attempts":[],"preferences":{"minutes":5,"newPerDay":3,"fastSeconds":4,"pauseDays":7,"dailyGoal":0,"weeklyGoal":0,"category":""}}');`,
];

export function migrate(database: Database): void {
  database.execSync('BEGIN IMMEDIATE');
  try {
    const version = database.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version;
    if (version === undefined || version > migrations.length) {
      throw new Error('Cette base nécessite une version plus récente de PAO.');
    }
    for (let index = version; index < migrations.length; index += 1) {
      database.execSync(migrations[index]);
      database.execSync(`PRAGMA user_version = ${index + 1}`);
    }
    database.execSync('COMMIT');
  } catch (error) {
    database.execSync('ROLLBACK');
    throw error;
  }
}
