import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { database } from '../infra/database.js';

import { existsSync } from 'node:fs';

const migrationDirectory = existsSync(join(process.cwd(), 'db', 'migrations'))
  ? join(process.cwd(), 'db', 'migrations')
  : join(process.cwd(), '..', '..', 'db', 'migrations');
const files = (await readdir(migrationDirectory)).filter((file) => file.endsWith('.sql')).sort();
await database.query(`CREATE TABLE IF NOT EXISTS schema_migrations (filename TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
for (const file of files) {
  const exists = await database.query('SELECT 1 FROM schema_migrations WHERE filename = $1', [file]);
  if (exists.rowCount) continue;
  const sql = await readFile(join(migrationDirectory, file), 'utf8');
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    await client.query('COMMIT');
    console.log(`Applied ${file}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
await database.end();
