import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { draftReview, listDashboard, submitFeedback, updateFeedbackItem, type AppEnv } from "../src/app";
import { SCHEMA } from "../src/schema";
import { LogEmailProvider } from "../src/providers/email";
import { ScriptedLlmProvider } from "../src/providers/llm";
import { LogSmsProvider } from "../src/providers/sms";
import { sqlDbFromRunner } from "../src/storage/sql-db";

function openEnv(): AppEnv {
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
  return {
    db: sql,
    email: new LogEmailProvider(),
    sms: new LogSmsProvider(),
    llm: new ScriptedLlmProvider(),
    publicOrigin: "https://review-reputation-agent.example",
  };
}

describe("Vouch rating flow", () => {
  it("drafts a 5-star review the customer can copy", async () => {
    const env = openEnv();
    await env.db.exec?.(SCHEMA);
    const draft = await draftReview(env, "jonah-briggs", {
      rating: 5,
      comment: "Cabinets look sharp and the crew cleaned up.",
    });
    expect(draft.route).toBe("google");
    expect(draft.showGoogle).toBe(true);
    expect(draft.googleReviewUrl).toContain("https://");
    expect(draft.draft.length).toBeGreaterThan(24);
    expect(draft.customerEdits).toBe(true);
  });

  it("stores private feedback exactly as the customer wrote it", async () => {
    const env = openEnv();
    await env.db.exec?.(SCHEMA);
    const comment = "The grout is uneven and the crew left debris in the hall.";
    const result = await submitFeedback(env, "maya-ellison", { rating: 2, comment });
    expect(result.route).toBe("private");
    expect(result.comment).toBe(comment);
    expect(result.showGoogle).toBe(false);
    expect(result.googleReviewUrl).toBeUndefined();
    expect(result.message.toLowerCase()).not.toContain("google");

    const stored = await env.db.prepare("SELECT comment, status FROM feedback WHERE job_id = (SELECT id FROM jobs WHERE feedback_token = ?)").bind("maya-ellison").first<{ comment: string; status: string }>();
    expect(stored?.comment).toBe(comment);
    expect(stored?.status).toBe("new");

    const dash = await listDashboard(env);
    expect(dash.alerts.some((alert) => alert.customer_name === "Maya Ellison")).toBe(true);
    expect(dash.tasks.some((task) => task.title === "Call Maya Ellison")).toBe(true);
    expect(dash.metrics.privateFeedback).toBeGreaterThan(0);

    const item = dash.feedback.find((row) => row.customer_name === "Maya Ellison");
    expect(item).toBeTruthy();
    await updateFeedbackItem(env, String(item!.id), { status: "resolved", notes: "Called and scheduled a return visit." });
    const after = await listDashboard(env);
    expect(after.metrics.recoveredCustomers).toBeGreaterThan(0);
  });

  it("rejects a review draft for a low rating", async () => {
    const env = openEnv();
    await env.db.exec?.(SCHEMA);
    await expect(draftReview(env, "maya-ellison", { rating: 2, comment: "Late." })).rejects.toThrow(/4 and 5/);
  });
});
