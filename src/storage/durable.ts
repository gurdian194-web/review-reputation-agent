import { DurableObject } from "cloudflare:workers";
import { SCHEMA } from "../schema";

const FEEDBACK_COLUMNS: Array<[string, string]> = [
  ["status", "TEXT NOT NULL DEFAULT 'new'"],
  ["notes", "TEXT"],
  ["summary", "TEXT"],
  ["recovery_action", "TEXT"],
  ["llm_source", "TEXT"],
  ["updated_at", "TEXT"],
];

export class ReviewStore extends DurableObject<Record<string, never>> {
  constructor(ctx: DurableObjectState, env: Record<string, never>) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(SCHEMA);
      const existing = new Set(
        this.ctx.storage.sql.exec("PRAGMA table_info(feedback)").toArray().map((row) => String(row.name)),
      );
      for (const [name, definition] of FEEDBACK_COLUMNS) {
        if (!existing.has(name)) this.ctx.storage.sql.exec(`ALTER TABLE feedback ADD COLUMN ${name} ${definition}`);
      }
      this.ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status, created_at)");
    });
  }

  async sqlAll(sql: string, params: unknown[]): Promise<Record<string, unknown>[]> {
    return this.ctx.storage.sql.exec(sql, ...params).toArray() as Record<string, unknown>[];
  }

  async sqlRun(sql: string, params: unknown[]): Promise<void> {
    this.ctx.storage.sql.exec(sql, ...params).toArray();
  }

  async sqlExec(sql: string): Promise<void> {
    this.ctx.storage.sql.exec(sql);
  }
}
