import fs from 'fs';
import { DATABASE_URL, DB_PATH } from './config';
import { NotesDatabase } from './db';
import { PostgresNotesDatabase } from './pgDb';

async function migrate(): Promise<void> {
  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is required to migrate to PostgreSQL.');
  }
  if (!fs.existsSync(DB_PATH)) {
    console.log(`No local SQLite file found at ${DB_PATH}; nothing to migrate.`);
    return;
  }

  const sqliteDb = await NotesDatabase.open(DB_PATH);
  const pgDb = await PostgresNotesDatabase.open(DATABASE_URL);

  try {
    const notes = sqliteDb.listNotes();
    let inserted = 0;

    for (const note of notes) {
      const didInsert = await pgDb.upsertMigratedNote(note);
      if (didInsert) {
        inserted += 1;
      }
    }

    const totalInPg = await pgDb.countNotes();
    console.log(
      `Migration complete: ${notes.length} SQLite note(s) checked, ${inserted} inserted, ${totalInPg} total in PostgreSQL.`,
    );
  } finally {
    sqliteDb.close();
    await pgDb.close();
  }
}

migrate().catch((err) => {
  console.error('SQLite to PostgreSQL migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
