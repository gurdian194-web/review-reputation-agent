import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { analyzeReviews, completeJob, createJob, getFeedbackPage, importReview, listDashboard, listOutbox, runRequests, submitFeedback, type AppEnv } from "../src/app";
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

describe("review desk workflow", () => {
  it("writes fallback requests, analyzes a negative review, and alerts on low private feedback", async () => {
    const env = openEnv();
    await env.db.exec?.(SCHEMA);

    const requests = await runRequests(env);
    expect(requests.count).toBeGreaterThan(0);
    expect(requests.generated.every((item) => item.source === "fallback")).toBe(true);

    const imported = await importReview(env, {
      author: "Riley Quinn",
      rating: 1,
      body: "They left dust everywhere, showed up late, and never returned my calls.",
    });
    expect(imported.id).toBeTruthy();

    const analyzed = await analyzeReviews(env);
    const riley = analyzed.analyzed.find((item) => item.author === "Riley Quinn");
    expect(riley?.sentiment).toBe("negative");
    expect(riley?.replyDraft).toMatch(/Riley/);

    const dashBefore = await listDashboard(env);
    expect(dashBefore.tasks.some((task) => task.title === "Call Riley Quinn")).toBe(true);

    const unrated = await getFeedbackPage(env, "maya-ellison");
    expect(unrated?.showGoogle).toBe(false);
    expect(unrated?.googleReviewUrl).toBeUndefined();
    const lowPage = await getFeedbackPage(env, "maya-ellison", 2);
    expect(lowPage?.showGoogle).toBe(false);
    expect(lowPage?.googleReviewUrl).toBeUndefined();
    const highPage = await getFeedbackPage(env, "maya-ellison", 5);
    expect(highPage?.showGoogle).toBe(true);
    expect(highPage?.googleReviewUrl).toContain("https://");

    const outbox = await listOutbox(env);
    expect(outbox.messages.length).toBeGreaterThan(0);
    expect(outbox.messages.every((item) => String(item.body).includes("/feedback?token="))).toBe(true);
    expect(outbox.messages.every((item) => !String(item.body).includes("search.google.com/local/writereview"))).toBe(true);

    const feedback = await submitFeedback(env, "maya-ellison", {
      rating: 2,
      comment: "The grout is uneven and the crew left debris in the hall.",
    });
    expect(feedback.showGoogle).toBe(false);
    expect(feedback.googleReviewUrl).toBeUndefined();
    expect(feedback.privateFormOpened).toBe(true);

    const dashAfter = await listDashboard(env);
    expect(dashAfter.alerts.some((alert) => alert.customer_name === "Maya Ellison")).toBe(true);
  });

  it("marks a job complete and writes the first review request", async () => {
    const env = openEnv();
    await env.db.exec?.(SCHEMA);
    const created = await createJob(env, {
      customer: "Nina Brooks",
      email: "nina.brooks@example.com",
      phone: "206-555-0101",
      job: "Mudroom bench",
    });
    const completed = await completeJob(env, created!.job.id);
    expect(completed.request?.subject).toMatch(/Mudroom bench/);
    expect(completed.job?.job.status).toBe("review_requested");
  });
});
