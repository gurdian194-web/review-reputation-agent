import type { SqlDb } from "./db";

const FEEDBACK_COLUMNS: Array<[string, string]> = [
  ["status", "TEXT NOT NULL DEFAULT 'new'"],
  ["notes", "TEXT"],
  ["summary", "TEXT"],
  ["recovery_action", "TEXT"],
  ["llm_source", "TEXT"],
  ["updated_at", "TEXT"],
];

async function columns(db: SqlDb, table: string): Promise<Set<string>> {
  const rows = await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>();
  return new Set(rows.results.map((row) => row.name));
}

export async function migrate(db: SqlDb): Promise<void> {
  const existing = await columns(db, "feedback");
  if (existing.size === 0) return;
  for (const [name, definition] of FEEDBACK_COLUMNS) {
    if (!existing.has(name)) {
      await db.prepare(`ALTER TABLE feedback ADD COLUMN ${name} ${definition}`).run();
    }
  }
  await db.exec?.(`
    CREATE TABLE IF NOT EXISTS rating_events (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      draft TEXT,
      google_clicked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_rating_events_job ON rating_events(job_id, created_at);
  `);
}
