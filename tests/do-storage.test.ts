import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { SCHEMA } from "../src/schema";
import { ensureSeeded, seedCompletedJobCount, seedJobCount, seedReviewCount } from "../src/seed";
import { sqlDbFromRunner } from "../src/storage/sql-db";

function openMemoryDb() {
  const db = new DatabaseSync(":memory:");
  const sql = sqlDbFromRunner({
    all(query, params) {
      return db.prepare(query).all(...params) as Record<string, unknown>[];
    },
    run(query, params) {
      db.prepare(query).run(...params);
    },
    exec(query) {
      db.exec(query);
    },
  });
  return { db, sql };
}

describe("Durable Object SQLite storage", () => {
  it("keeps the Worker schema aligned with the SQL migration", () => {
    const migration = readFileSync(new URL("../migrations/0001_init.sql", import.meta.url), "utf8");
    const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
    expect(normalize(SCHEMA)).toBe(normalize(migration));
  });

  it("applies the schema, seeds the demo shop, and reads a job back", async () => {
    const { sql } = openMemoryDb();
    await sql.exec?.(SCHEMA);
    await ensureSeeded(sql, "2026-12-31");

    const jobs = await sql.prepare("SELECT COUNT(*) AS count FROM jobs").first<{ count: number }>();
    const reviews = await sql.prepare("SELECT COUNT(*) AS count FROM reviews").first<{ count: number }>();
    expect(jobs?.count).toBe(seedJobCount());
    expect(reviews?.count).toBe(seedReviewCount());
    expect(seedCompletedJobCount()).toBe(10);
    expect(seedReviewCount()).toBe(25);

    const job = await sql.prepare("SELECT customer_name, job, status FROM jobs WHERE feedback_token = ?").bind("maya-ellison").first<{
      customer_name: string;
      job: string;
      status: string;
    }>();
    expect(job).toEqual({ customer_name: "Maya Ellison", job: "Hall bath retile", status: "completed" });
  });

  it("binds parameters instead of interpolating review input", async () => {
    const { sql } = openMemoryDb();
    await sql.exec?.(SCHEMA);
    await sql.prepare(
      `INSERT INTO reviews (
        id, job_id, author, rating, body, source, reviewed_at, reply_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      "rev-1",
      null,
      "O'Hara <script>",
      1,
      "Uneven grout and nobody called back.",
      "google",
      "2026-12-31T00:00:00.000Z",
      "none",
      "2026-12-31T00:00:00.000Z",
    ).run();

    const row = await sql.prepare("SELECT author FROM reviews WHERE id = ?").bind("rev-1").first<{ author: string }>();
    expect(row?.author).toBe("O'Hara <script>");
    const missing = await sql.prepare("SELECT author FROM reviews WHERE id = ?").bind("missing").first();
    expect(missing).toBeNull();
  });
});
