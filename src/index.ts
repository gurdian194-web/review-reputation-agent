import { Hono } from "hono";
import {
  analyzeReviews,
  approveReply,
  bootstrap,
  completeAlert,
  completeJob,
  completeTask,
  createJob,
  draftReview,
  getFeedbackPage,
  getJobDetail,
  importReview,
  importReviewsCsv,
  listDashboard,
  listOutbox,
  recordGoogleClick,
  resetDemo,
  runRequests,
  submitFeedback,
  updateFeedbackItem,
  type AppEnv,
} from "./app";
import { createEmailProvider, type CloudflareEmailBinding } from "./providers/email";
import { createLlmProvider } from "./providers/llm";
import { createSmsProvider } from "./providers/sms";
import { allowRequest, clientKey } from "./security";
import { durableObjectSql } from "./storage/adapters";
import { ReviewStore } from "./storage/durable";

export { ReviewStore };

type Bindings = {
  REVIEWS: DurableObjectNamespace<ReviewStore>;
  AI?: Ai;
  ASSETS: Fetcher;
  EMAIL?: CloudflareEmailBinding;
  STORAGE?: string;
  DEMO_MODE?: string;
  LLM_MODEL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string;
};

function originOf(request: Request): string {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function appEnv(env: Bindings, origin: string): AppEnv {
  return {
    db: durableObjectSql(env.REVIEWS.getByName("harbor-and-pine")),
    email: createEmailProvider({
      demoMode: env.DEMO_MODE !== "false",
      resendApiKey: env.RESEND_API_KEY,
      cloudflareEmail: env.EMAIL,
      from: env.EMAIL_FROM || "Vouch <reviews@harborandpine.example>",
    }),
    sms: createSmsProvider({
      demoMode: env.DEMO_MODE !== "false",
      accountSid: env.TWILIO_ACCOUNT_SID,
      authToken: env.TWILIO_AUTH_TOKEN,
      from: env.TWILIO_FROM,
    }),
    llm: createLlmProvider(env.AI, env.LLM_MODEL || "@cf/meta/llama-3.1-8b-instruct-fast"),
    publicOrigin: origin,
  };
}

function limited(request: Request, bucket: string, limit: number): boolean {
  return allowRequest(`${bucket}:${clientKey(request)}`, limit, 10 * 60 * 1000);
}

const app = new Hono<{ Bindings: Bindings }>();

app.onError((error, c) => {
  console.error(JSON.stringify({ event: "request.error", message: error.message }));
  return c.json({ error: error.message }, 400);
});

app.get("/api/health", async (c) => {
  const runtime = appEnv(c.env, originOf(c.req.raw));
  await bootstrap(runtime);
  return c.json({
    ok: true,
    service: "review-reputation-agent",
    product: "Vouch",
    storage: "durable-object-sqlite",
    llm: runtime.llm.name,
    model: runtime.llm.model,
    email: runtime.email.name,
    sms: runtime.sms.name,
    demoMode: c.env.DEMO_MODE !== "false",
  });
});

app.get("/api/dashboard", async (c) => c.json(await listDashboard(appEnv(c.env, originOf(c.req.raw)))));
app.get("/api/outbox", async (c) => c.json(await listOutbox(appEnv(c.env, originOf(c.req.raw)))));
app.get("/api/jobs/:id", async (c) => {
  const detail = await getJobDetail(appEnv(c.env, originOf(c.req.raw)), c.req.param("id"));
  if (!detail) return c.json({ error: "Job not found" }, 404);
  return c.json(detail);
});
app.post("/api/jobs", async (c) => {
  if (!limited(c.req.raw, "job-create", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await createJob(appEnv(c.env, originOf(c.req.raw)), await c.req.json()));
});
app.post("/api/jobs/:id/complete", async (c) => {
  if (!limited(c.req.raw, "job-complete", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await completeJob(appEnv(c.env, originOf(c.req.raw)), c.req.param("id")));
});
app.post("/api/reviews", async (c) => {
  if (!limited(c.req.raw, "review-import", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await importReview(appEnv(c.env, originOf(c.req.raw)), await c.req.json()));
});
app.post("/api/reviews/import", async (c) => {
  if (!limited(c.req.raw, "review-csv", 10)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  const body = await c.req.json<{ csv?: string }>();
  return c.json(await importReviewsCsv(appEnv(c.env, originOf(c.req.raw)), body.csv ?? ""));
});
app.post("/api/reviews/analyze", async (c) => {
  if (!limited(c.req.raw, "review-analyze", 12)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await analyzeReviews(appEnv(c.env, originOf(c.req.raw))));
});
app.post("/api/reviews/:id/reply", async (c) => {
  const body = await c.req.json<{ reply?: string }>();
  return c.json(await approveReply(appEnv(c.env, originOf(c.req.raw)), c.req.param("id"), body.reply));
});
app.get("/api/feedback/:token", async (c) => {
  const page = await getFeedbackPage(appEnv(c.env, originOf(c.req.raw)), c.req.param("token"), c.req.query("rating"));
  if (!page) return c.json({ error: "Feedback link not found" }, 404);
  return c.json(page);
});
app.post("/api/feedback/:token", async (c) => {
  if (!limited(c.req.raw, "feedback", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await submitFeedback(appEnv(c.env, originOf(c.req.raw)), c.req.param("token"), await c.req.json()));
});
app.post("/api/feedback/:token/draft", async (c) => {
  if (!limited(c.req.raw, "draft", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await draftReview(appEnv(c.env, originOf(c.req.raw)), c.req.param("token"), await c.req.json()));
});
app.post("/api/feedback/:token/google-click", async (c) => {
  if (!limited(c.req.raw, "google-click", 20)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await recordGoogleClick(appEnv(c.env, originOf(c.req.raw)), c.req.param("token"), await c.req.json()));
});
app.post("/api/inbox/:id", async (c) => {
  return c.json(await updateFeedbackItem(appEnv(c.env, originOf(c.req.raw)), c.req.param("id"), await c.req.json()));
});
app.post("/api/jobs/requests", async (c) => {
  if (!limited(c.req.raw, "requests", 12)) return c.json({ error: "Too many requests. Try again shortly." }, 429);
  return c.json(await runRequests(appEnv(c.env, originOf(c.req.raw))));
});
app.post("/api/tasks/:id/done", async (c) => c.json(await completeTask(appEnv(c.env, originOf(c.req.raw)), c.req.param("id"))));
app.post("/api/alerts/:id/done", async (c) => c.json(await completeAlert(appEnv(c.env, originOf(c.req.raw)), c.req.param("id"))));
app.post("/api/demo/reset", async (c) => {
  await resetDemo(appEnv(c.env, originOf(c.req.raw)));
  return c.json({ ok: true });
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      const runtime = appEnv(env, "https://review-reputation-agent.gurdian194.workers.dev");
      await runRequests(runtime);
      await analyzeReviews(runtime);
    })());
  },
};
