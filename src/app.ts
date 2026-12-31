import { id, nowIso, type SqlDb } from "./db";
import {
  analysisPrompt,
  draftPrompt,
  fallbackEmail,
  fallbackRecovery,
  fallbackReply,
  fallbackReviewDraft,
  fallbackSms,
  parseRecovery,
  recoveryPrompt,
  replyPrompt,
  requestPrompt,
  requestSubject,
  sanitizeCopy,
  sanitizeDraft,
  sanitizeReply,
} from "./domain/copy";
import { todayUtc } from "./domain/dates";
import { clickThroughRate, isFeedbackStatus, isHighRating, isLowRating, parseRating, publicReviewAccess, ratingRoute } from "./domain/feedback";
import { averageRating, conversionRate, ratingTrend, reviewVelocity, sentimentByTopic } from "./domain/metrics";
import { migrate } from "./migrate";
import { nextDueStep } from "./domain/sequence";
import { analyzeReviewHeuristic, isNegativeReview, parseAnalysis } from "./domain/sentiment";
import {
  isTopic,
  type Channel,
  type Job,
  type JobStatus,
  type ReplyStatus,
  type RequestStep,
  type Review,
  type Sentiment,
  type Topic,
} from "./domain/types";
import type { EmailProvider } from "./providers/email";
import type { LlmProvider } from "./providers/llm";
import type { SmsProvider } from "./providers/sms";
import { clip, requiredEmail, requiredPhone } from "./security";
import { COMPANY, ensureSeeded, resetDemo as resetSeed } from "./seed";
import { SCHEMA } from "./schema";

export interface AppEnv {
  db: SqlDb;
  email: EmailProvider;
  sms: SmsProvider;
  llm: LlmProvider;
  publicOrigin: string;
}

interface OutboxRow {
  id: string;
  job_id: string | null;
  channel: string;
  to_addr: string;
  subject: string;
  body: string;
  provider: string;
  created_at: string;
}

interface AlertRow {
  id: string;
  job_id: string | null;
  review_id: string | null;
  customer_name: string;
  title: string;
  body: string;
  severity: string;
  status: string;
  created_at: string;
}

interface TaskRow {
  id: string;
  job_id: string | null;
  review_id: string | null;
  customer_name: string;
  title: string;
  reason: string;
  status: string;
  created_at: string;
}

function asJob(row: Record<string, unknown>): Job {
  return {
    id: String(row.id),
    customer_name: String(row.customer_name),
    customer_email: String(row.customer_email),
    customer_phone: String(row.customer_phone),
    job: String(row.job),
    status: String(row.status) as JobStatus,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    review_id: row.review_id ? String(row.review_id) : null,
    feedback_token: String(row.feedback_token),
    last_request_step: row.last_request_step ? String(row.last_request_step) : null,
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function parseTopics(value: unknown): Topic[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(String(value)) as unknown;
    return Array.isArray(parsed) ? parsed.map(String).filter(isTopic) : [];
  } catch {
    return [];
  }
}

function asReview(row: Record<string, unknown>): Review {
  return {
    id: String(row.id),
    job_id: row.job_id ? String(row.job_id) : null,
    author: String(row.author),
    rating: Number(row.rating),
    body: String(row.body),
    source: String(row.source),
    reviewed_at: String(row.reviewed_at),
    sentiment: row.sentiment ? String(row.sentiment) as Sentiment : null,
    topics: parseTopics(row.topics),
    summary: row.summary ? String(row.summary) : null,
    reply_draft: row.reply_draft ? String(row.reply_draft) : null,
    reply_final: row.reply_final ? String(row.reply_final) : null,
    reply_status: String(row.reply_status) as ReplyStatus,
    llm_source: row.llm_source ? String(row.llm_source) : null,
    analyzed_at: row.analyzed_at ? String(row.analyzed_at) : null,
    created_at: String(row.created_at),
  };
}

async function setting(db: SqlDb, key: string, fallback: string): Promise<string> {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first<{ value: string }>();
  return row?.value || fallback;
}

async function companyName(db: SqlDb): Promise<string> {
  return setting(db, "company", COMPANY.name);
}

async function ownerName(db: SqlDb): Promise<string> {
  return setting(db, "owner", COMPANY.owner);
}

async function googleReviewUrl(db: SqlDb): Promise<string> {
  return setting(db, "google_review_url", COMPANY.googleReviewUrl);
}

function feedbackUrl(origin: string, token: string): string {
  return `${origin.replace(/\/$/, "")}/feedback?token=${encodeURIComponent(token)}`;
}

function newToken(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

async function sentSteps(db: SqlDb, jobId: string): Promise<string[]> {
  const rows = await db.prepare("SELECT DISTINCT step FROM review_requests WHERE job_id = ?").bind(jobId).all<{ step: string }>();
  return rows.results.map((row) => row.step);
}

async function openTask(db: SqlDb, customer: string, title: string, reason: string, jobId: string | null, reviewId: string | null): Promise<void> {
  const existing = await db.prepare(
    "SELECT id FROM owner_tasks WHERE customer_name = ? AND title = ? AND status = ?",
  ).bind(customer, title, "open").first<{ id: string }>();
  if (existing) return;
  await db.prepare(
    "INSERT INTO owner_tasks (id, job_id, review_id, customer_name, title, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(id(), jobId, reviewId, customer, title, reason, "open", nowIso()).run();
}

async function openAlert(db: SqlDb, customer: string, title: string, body: string, jobId: string | null, reviewId: string | null): Promise<void> {
  await db.prepare(
    "INSERT INTO alerts (id, job_id, review_id, customer_name, title, body, severity, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(id(), jobId, reviewId, customer, title, body, "urgent", "open", nowIso()).run();
}

export async function bootstrap(env: AppEnv): Promise<void> {
  await env.db.exec?.(SCHEMA);
  await migrate(env.db);
  await ensureSeeded(env.db);
}

async function writeRequest(env: AppEnv, job: Job, step: RequestStep, today: string): Promise<{ source: string; subject: string }> {
  const company = await companyName(env.db);
  const pageUrl = feedbackUrl(env.publicOrigin, job.feedback_token);
  const emailFallback = fallbackEmail(job, step, company, pageUrl);
  const smsFallback = fallbackSms(job, step, company, pageUrl);
  let emailBody = emailFallback;
  let smsBody = smsFallback;
  let source = "fallback";

  try {
    const draftedEmail = await env.llm.complete([
      { role: "system", content: "You write short notes asking a customer how a remodeling job went. Point them to the shop's rating page." },
      { role: "user", content: requestPrompt(job, step, company, pageUrl, "email") },
    ]);
    const cleanedEmail = sanitizeCopy(draftedEmail, emailFallback, pageUrl);
    if (cleanedEmail !== emailFallback && env.llm.name === "workers-ai") {
      emailBody = cleanedEmail;
      source = "workers-ai";
    }
    const draftedSms = await env.llm.complete([
      { role: "system", content: "You write short SMS notes asking how a job went. Include the rating page link." },
      { role: "user", content: requestPrompt(job, step, company, pageUrl, "sms") },
    ]);
    const cleanedSms = sanitizeCopy(draftedSms, smsFallback, pageUrl);
    if (cleanedSms !== smsFallback && env.llm.name === "workers-ai") {
      smsBody = cleanedSms;
      source = "workers-ai";
    }
  } catch (error) {
    console.error(JSON.stringify({ event: "llm.request.fallback", message: error instanceof Error ? error.message : "llm failed" }));
  }

  const subject = requestSubject(job, step, company);
  await env.email.send({ to: job.customer_email, subject, text: emailBody });
  await env.sms.send({ to: job.customer_phone, text: smsBody });

  const sentAt = nowIso();
  for (const channel of ["email", "sms"] as Channel[]) {
    const body = channel === "email" ? emailBody : smsBody;
    const to = channel === "email" ? job.customer_email : job.customer_phone;
    await env.db.prepare(
      "INSERT INTO review_requests (id, job_id, step, channel, subject, body, llm_source, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id(), job.id, step, channel, channel === "email" ? subject : "SMS review request", body, source, sentAt).run();
    await env.db.prepare(
      "INSERT INTO outbox (id, job_id, channel, to_addr, subject, body, provider, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(id(), job.id, channel, to, channel === "email" ? subject : "SMS review request", body, channel === "email" ? env.email.name : env.sms.name, sentAt).run();
  }

  await env.db.prepare(
    "UPDATE jobs SET status = ?, last_request_step = ?, updated_at = ? WHERE id = ?",
  ).bind(job.status === "reviewed" ? "reviewed" : "review_requested", step, nowIso(), job.id).run();
  return { source, subject };
}

export async function runRequests(env: AppEnv) {
  await bootstrap(env);
  const today = todayUtc();
  const jobs = (await env.db.prepare("SELECT * FROM jobs").all<Record<string, unknown>>()).results.map(asJob);
  const generated: Array<{ customer: string; job: string; step: string; source: string }> = [];

  for (const job of jobs) {
    const due = nextDueStep(job, today, await sentSteps(env.db, job.id));
    if (!due) continue;
    const written = await writeRequest(env, job, due.id, today);
    generated.push({ customer: job.customer_name, job: job.job, step: due.id, source: written.source });
  }

  console.log(JSON.stringify({ event: "requests.run", count: generated.length, today }));
  return { today, generated, count: generated.length };
}

async function analyzeOne(env: AppEnv, review: Review): Promise<Review> {
  const fallback = analyzeReviewHeuristic(review.rating, review.body);
  let analysis = fallback;
  let source = "fallback";
  try {
    const raw = await env.llm.complete([
      { role: "system", content: "You classify contractor Google reviews. Return JSON only." },
      { role: "user", content: analysisPrompt(review) },
    ]);
    if (raw) {
      analysis = parseAnalysis(raw, fallback);
      source = env.llm.name === "workers-ai" ? "workers-ai" : "fallback";
    }
  } catch {
    analysis = fallback;
    source = "fallback";
  }

  const company = await companyName(env.db);
  const owner = await ownerName(env.db);
  const replyFallback = fallbackReply({ ...review, sentiment: analysis.sentiment, topics: analysis.topics }, company, owner);
  let reply = replyFallback;
  try {
    const drafted = await env.llm.complete([
      { role: "system", content: "You draft professional public review replies in a remodeling owner's voice." },
      { role: "user", content: replyPrompt(review, company, owner, analysis.sentiment, analysis.topics) },
    ]);
    const cleaned = sanitizeReply(drafted, replyFallback);
    if (cleaned !== replyFallback && env.llm.name === "workers-ai") reply = cleaned;
  } catch {
    reply = replyFallback;
  }

  const analyzedAt = nowIso();
  await env.db.prepare(
    `UPDATE reviews SET sentiment = ?, topics = ?, summary = ?, reply_draft = ?, reply_status = ?, llm_source = ?, analyzed_at = ? WHERE id = ?`,
  ).bind(analysis.sentiment, JSON.stringify(analysis.topics), analysis.summary, reply, review.reply_status === "approved" ? "approved" : "draft", source, analyzedAt, review.id).run();

  if (isNegativeReview(review.rating, analysis.sentiment)) {
    await openTask(env.db, review.author, `Call ${review.author}`, analysis.summary, review.job_id, review.id);
    await openAlert(env.db, review.author, `Call this customer: ${review.author}`, analysis.summary, review.job_id, review.id);
  }

  const updated = await env.db.prepare("SELECT * FROM reviews WHERE id = ?").bind(review.id).first<Record<string, unknown>>();
  return asReview(updated ?? {});
}

export async function analyzeReviews(env: AppEnv) {
  await bootstrap(env);
  const rows = (await env.db.prepare("SELECT * FROM reviews WHERE analyzed_at IS NULL ORDER BY reviewed_at DESC").all<Record<string, unknown>>()).results.map(asReview);
  const analyzed = [];
  for (const review of rows) {
    const result = await analyzeOne(env, review);
    analyzed.push({
      id: result.id,
      author: result.author,
      rating: result.rating,
      sentiment: result.sentiment,
      topics: result.topics,
      source: result.llm_source,
      replyDraft: result.reply_draft,
    });
  }
  return { count: analyzed.length, analyzed };
}

async function matchJob(db: SqlDb, author: string): Promise<Job | null> {
  const row = await db.prepare(
    "SELECT * FROM jobs WHERE lower(customer_name) = lower(?) AND status != ? ORDER BY completed_at DESC LIMIT 1",
  ).bind(author, "reviewed").first<Record<string, unknown>>();
  return row ? asJob(row) : null;
}

async function markReviewed(db: SqlDb, job: Job, reviewId: string, reviewedAt: string): Promise<void> {
  await db.prepare(
    "UPDATE jobs SET status = ?, reviewed_at = ?, review_id = ?, updated_at = ? WHERE id = ?",
  ).bind("reviewed", reviewedAt, reviewId, nowIso(), job.id).run();
}

export async function importReview(env: AppEnv, input: Record<string, unknown>) {
  await bootstrap(env);
  const author = clip(input.author, 80);
  const body = clip(input.body, 2000);
  const rating = parseRating(input.rating);
  if (!author) throw new Error("Enter the reviewer name.");
  if (body.length < 8) throw new Error("Paste the review text.");
  const reviewedAt = clip(input.reviewedAt ?? input.reviewed_at, 30) || nowIso();
  const reviewId = id();
  const job = await matchJob(env.db, author);
  await env.db.prepare(
    `INSERT INTO reviews (
      id, job_id, author, rating, body, source, reviewed_at, sentiment, topics, summary,
      reply_draft, reply_final, reply_status, llm_source, analyzed_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(reviewId, job?.id ?? null, author, rating, body, clip(input.source, 40) || "google", reviewedAt, null, null, null, null, null, "none", null, null, nowIso()).run();
  if (job) await markReviewed(env.db, job, reviewId, reviewedAt);
  return { id: reviewId, matchedJob: job?.customer_name ?? null };
}

export async function importReviewsCsv(env: AppEnv, csv: string) {
  const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Paste a CSV with a header row and at least one review.");
  const header = lines[0]!.toLowerCase().split(",").map((cell) => cell.trim());
  const idx = (name: string) => header.indexOf(name);
  if (idx("author") < 0 || idx("rating") < 0 || idx("body") < 0) {
    throw new Error("CSV needs author, rating, and body columns.");
  }
  const imported = [];
  for (const line of lines.slice(1, 51)) {
    const cells = line.split(",").map((cell) => cell.trim());
    imported.push(await importReview(env, {
      author: cells[idx("author")],
      rating: cells[idx("rating")],
      body: cells[idx("body")],
      reviewedAt: idx("reviewed_at") >= 0 ? cells[idx("reviewed_at")] : undefined,
    }));
  }
  return { imported: imported.length };
}

export async function approveReply(env: AppEnv, reviewId: string, reply: unknown) {
  await bootstrap(env);
  const row = await env.db.prepare("SELECT * FROM reviews WHERE id = ?").bind(reviewId).first<Record<string, unknown>>();
  if (!row) throw new Error("Review not found.");
  const text = clip(reply, 900) || String(row.reply_draft ?? "");
  if (text.length < 12) throw new Error("Write a reply before approving.");
  await env.db.prepare(
    "UPDATE reviews SET reply_final = ?, reply_draft = ?, reply_status = ? WHERE id = ?",
  ).bind(text, text, "approved", reviewId).run();
  const updated = await env.db.prepare("SELECT * FROM reviews WHERE id = ?").bind(reviewId).first<Record<string, unknown>>();
  return asReview(updated ?? row);
}

export async function createJob(env: AppEnv, input: Record<string, unknown>) {
  await bootstrap(env);
  const customer = clip(input.customer ?? input.customer_name, 80);
  const jobName = clip(input.job, 120);
  if (!customer) throw new Error("Enter a customer name.");
  if (!jobName) throw new Error("Enter a job name.");
  const email = requiredEmail(input.email ?? input.customer_email);
  const phone = requiredPhone(input.phone ?? input.customer_phone);
  const jobId = id();
  const created = nowIso();
  await env.db.prepare(
    `INSERT INTO jobs (
      id, customer_name, customer_email, customer_phone, job, status, completed_at, reviewed_at, review_id,
      feedback_token, last_request_step, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(jobId, customer, email, phone, jobName, "scheduled", null, null, null, newToken(), null, clip(input.notes, 400) || null, created, created).run();
  return getJobDetail(env, jobId);
}

export async function completeJob(env: AppEnv, jobId: string) {
  await bootstrap(env);
  const row = await env.db.prepare("SELECT * FROM jobs WHERE id = ?").bind(jobId).first<Record<string, unknown>>();
  if (!row) throw new Error("Job not found.");
  const job = asJob(row);
  if (job.status === "reviewed") throw new Error("This job already has a review.");
  const completedAt = job.completed_at ?? nowIso();
  await env.db.prepare(
    "UPDATE jobs SET status = ?, completed_at = ?, updated_at = ? WHERE id = ?",
  ).bind("completed", completedAt, nowIso(), jobId).run();
  const updated = asJob({ ...row, status: "completed", completed_at: completedAt });
  const due = nextDueStep(updated, todayUtc(), await sentSteps(env.db, jobId));
  let request = null;
  if (due?.id === "initial") {
    request = await writeRequest(env, updated, "initial", todayUtc());
  }
  return { job: await getJobDetail(env, jobId), request };
}

export async function getJobDetail(env: AppEnv, jobId: string) {
  await bootstrap(env);
  const row = await env.db.prepare("SELECT * FROM jobs WHERE id = ?").bind(jobId).first<Record<string, unknown>>();
  if (!row) return null;
  const job = asJob(row);
  const requests = (await env.db.prepare("SELECT * FROM review_requests WHERE job_id = ? ORDER BY sent_at ASC").bind(jobId).all<Record<string, unknown>>()).results;
  return {
    job: {
      ...job,
      feedbackUrl: feedbackUrl(env.publicOrigin, job.feedback_token),
      googleReviewUrl: await googleReviewUrl(env.db),
    },
    requests,
  };
}

export async function getFeedbackPage(env: AppEnv, token: string, ratingValue?: unknown) {
  await bootstrap(env);
  const row = await env.db.prepare("SELECT * FROM jobs WHERE feedback_token = ?").bind(clip(token, 40)).first<Record<string, unknown>>();
  if (!row) return null;
  const job = asJob(row);
  const reviewUrl = await googleReviewUrl(env.db);
  const rating = ratingValue == null || ratingValue === "" ? null : parseRating(ratingValue);
  return {
    company: await companyName(env.db),
    customer: job.customer_name,
    job: job.job,
    token: job.feedback_token,
    ...publicReviewAccess(reviewUrl, rating),
    lowRatingOpensPrivateForm: true,
    product: "Vouch",
  };
}

async function jobForToken(env: AppEnv, token: string): Promise<Job> {
  const page = await getFeedbackPage(env, token);
  if (!page) throw new Error("This feedback link is not valid.");
  const row = await env.db.prepare("SELECT * FROM jobs WHERE feedback_token = ?").bind(page.token).first<Record<string, unknown>>();
  if (!row) throw new Error("This feedback link is not valid.");
  return asJob(row);
}

export async function draftReview(env: AppEnv, token: string, input: Record<string, unknown>) {
  await bootstrap(env);
  const job = await jobForToken(env, token);
  const rating = parseRating(input.rating);
  if (!isHighRating(rating)) throw new Error("A review draft is only offered for 4 and 5 star ratings.");
  const comment = typeof input.comment === "string" ? input.comment : "";
  const company = await companyName(env.db);
  const fallback = fallbackReviewDraft(job, rating, comment, company);
  let draft = fallback;
  let source = "fallback";
  try {
    const raw = await env.llm.complete([
      { role: "system", content: "You rewrite a customer's short note as a Google review draft in their own words. Return only the review text." },
      { role: "user", content: draftPrompt(job, rating, comment, company) },
    ]);
    const cleaned = sanitizeDraft(raw, fallback);
    if (cleaned !== fallback && env.llm.name === "workers-ai") {
      draft = cleaned;
      source = "workers-ai";
    }
  } catch {
    draft = fallback;
  }
  const reviewUrl = await googleReviewUrl(env.db);
  return {
    ok: true,
    rating,
    route: ratingRoute(rating),
    draft,
    source,
    customerEdits: true,
    ...publicReviewAccess(reviewUrl, rating),
  };
}

export async function recordGoogleClick(env: AppEnv, token: string, input: Record<string, unknown>) {
  await bootstrap(env);
  const job = await jobForToken(env, token);
  const rating = parseRating(input.rating);
  if (!isHighRating(rating)) throw new Error("Google click-through is tracked for 4 and 5 star ratings.");
  const comment = typeof input.comment === "string" ? input.comment.slice(0, 1200) : "";
  const draft = typeof input.draft === "string" ? input.draft.slice(0, 700) : "";
  await env.db.prepare(
    "INSERT INTO rating_events (id, job_id, rating, comment, draft, google_clicked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).bind(id(), job.id, rating, comment || null, draft || null, 1, nowIso()).run();
  return { ok: true, rating, ...publicReviewAccess(await googleReviewUrl(env.db), rating) };
}

export async function submitFeedback(env: AppEnv, token: string, input: Record<string, unknown>) {
  await bootstrap(env);
  const page = await getFeedbackPage(env, token);
  if (!page) throw new Error("This feedback link is not valid.");
  const rating = parseRating(input.rating);
  const comment = typeof input.comment === "string" ? input.comment : "";
  if (comment.length > 1200) throw new Error("Please keep the note under 1200 characters.");
  const job = await jobForToken(env, token);

  if (isHighRating(rating)) {
    await env.db.prepare(
      "INSERT INTO rating_events (id, job_id, rating, comment, draft, google_clicked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(id(), job.id, rating, comment || null, null, 0, nowIso()).run();
    return {
      ok: true,
      rating,
      route: ratingRoute(rating),
      privateFormOpened: false,
      ...publicReviewAccess(await googleReviewUrl(env.db), rating),
      message: "Thank you. You can leave a public Google review.",
    };
  }

  const stored = comment;
  const feedbackId = id();
  const created = nowIso();
  await env.db.prepare(
    `INSERT INTO feedback (id, job_id, rating, comment, status, notes, summary, recovery_action, llm_source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(feedbackId, job.id, rating, stored, "new", null, null, null, null, created, created).run();

  const fallback = fallbackRecovery(job.job, stored);
  let recovery = fallback;
  let source = "fallback";
  try {
    const raw = await env.llm.complete([
      { role: "system", content: "You summarize private customer feedback for a contractor owner. Return JSON only." },
      { role: "user", content: recoveryPrompt(job.job, job.customer_name, rating, stored) },
    ]);
    const parsed = parseRecovery(raw, fallback);
    if (env.llm.name === "workers-ai" && raw.trim()) {
      recovery = parsed;
      source = "workers-ai";
    }
  } catch {
    recovery = fallback;
  }
  await env.db.prepare(
    "UPDATE feedback SET summary = ?, recovery_action = ?, llm_source = ?, updated_at = ? WHERE id = ?",
  ).bind(recovery.summary, recovery.recovery, source, nowIso(), feedbackId).run();

  await openAlert(
    env.db,
    job.customer_name,
    `Urgent: ${rating}-star private feedback from ${job.customer_name}`,
    `${stored || `${job.customer_name} left a ${rating}-star rating.`}\n\n${recovery.summary}\nSuggested recovery: ${recovery.recovery}`,
    job.id,
    null,
  );
  await openTask(
    env.db,
    job.customer_name,
    `Call ${job.customer_name}`,
    `${recovery.summary} ${recovery.recovery}`,
    job.id,
    null,
  );

  return {
    ok: true,
    id: feedbackId,
    rating,
    route: ratingRoute(rating),
    comment: stored,
    privateFormOpened: true,
    summary: recovery.summary,
    recoveryAction: recovery.recovery,
    llmSource: source,
    ...publicReviewAccess(await googleReviewUrl(env.db), rating),
    message: "Thank you. The owner was alerted and will follow up.",
  };
}

export async function updateFeedbackItem(env: AppEnv, feedbackId: string, input: Record<string, unknown>) {
  await bootstrap(env);
  const row = await env.db.prepare("SELECT * FROM feedback WHERE id = ?").bind(feedbackId).first<Record<string, unknown>>();
  if (!row) throw new Error("Feedback item not found.");
  const status = typeof input.status === "string" ? input.status : String(row.status ?? "new");
  if (!isFeedbackStatus(status)) throw new Error("Status must be new, contacted, or resolved.");
  const notes = typeof input.notes === "string" ? input.notes.slice(0, 1200) : (row.notes == null ? null : String(row.notes));
  await env.db.prepare("UPDATE feedback SET status = ?, notes = ?, updated_at = ? WHERE id = ?")
    .bind(status, notes, nowIso(), feedbackId).run();
  return { ok: true, id: feedbackId, status, notes };
}

export async function listDashboard(env: AppEnv) {
  await bootstrap(env);
  const today = todayUtc();
  const jobs = (await env.db.prepare("SELECT * FROM jobs ORDER BY updated_at DESC").all<Record<string, unknown>>()).results.map(asJob);
  const reviews = (await env.db.prepare("SELECT * FROM reviews ORDER BY reviewed_at DESC").all<Record<string, unknown>>()).results.map(asReview);
  const alerts = (await env.db.prepare("SELECT * FROM alerts WHERE status = ? ORDER BY created_at DESC").bind("open").all<AlertRow>()).results;
  const tasks = (await env.db.prepare("SELECT * FROM owner_tasks WHERE status = ? ORDER BY created_at DESC").bind("open").all<TaskRow>()).results;
  const outbox = (await env.db.prepare("SELECT * FROM outbox ORDER BY created_at DESC LIMIT 60").all<OutboxRow>()).results;
  const requests = (await env.db.prepare("SELECT job_id FROM review_requests WHERE channel = ?").bind("email").all<{ job_id: string }>()).results;
  const requestedJobs = new Set(requests.map((row) => row.job_id));
  const reviewedAfterRequest = jobs.filter((job) => job.status === "reviewed" && requestedJobs.has(job.id)).length;
  const pendingReplies = reviews.filter((review) => review.reply_status !== "approved");
  const unanalyzed = reviews.filter((review) => !review.analyzed_at).length;
  const feedback = (await env.db.prepare(
    `SELECT feedback.*, jobs.customer_name, jobs.job, jobs.customer_phone
     FROM feedback JOIN jobs ON jobs.id = feedback.job_id
     ORDER BY feedback.created_at DESC`,
  ).all<Record<string, unknown>>()).results;
  const highRatings = await env.db.prepare("SELECT COUNT(*) AS count FROM rating_events WHERE rating >= 4").first<{ count: number }>();
  const googleClicks = await env.db.prepare("SELECT COUNT(*) AS count FROM rating_events WHERE rating >= 4 AND google_clicked = 1").first<{ count: number }>();
  const privateCount = feedback.length;
  const recovered = feedback.filter((row) => row.status === "resolved").length;

  return {
    product: "Vouch",
    company: await companyName(env.db),
    owner: await ownerName(env.db),
    city: COMPANY.city,
    today,
    googleReviewUrl: await googleReviewUrl(env.db),
    metrics: {
      averageRating: averageRating(reviews),
      reviewCount: reviews.length,
      velocity30: reviewVelocity(reviews, today, 30),
      conversion: conversionRate(requestedJobs.size, reviewedAfterRequest),
      pendingReplies: pendingReplies.length,
      unanalyzed,
      alertCount: alerts.length,
      callCount: tasks.length,
      privateFeedback: privateCount,
      recoveredCustomers: recovered,
      googleClickThrough: clickThroughRate(highRatings?.count ?? 0, googleClicks?.count ?? 0),
      highRatings: highRatings?.count ?? 0,
    },
    feedback,
    trend: ratingTrend(reviews),
    topics: sentimentByTopic(reviews),
    jobs: jobs.map((job) => ({
      ...job,
      feedbackUrl: feedbackUrl(env.publicOrigin, job.feedback_token),
    })),
    reviews,
    alerts,
    tasks,
    outbox,
    llm: env.llm.name,
    email: env.email.name,
    sms: env.sms.name,
  };
}

export async function listOutbox(env: AppEnv) {
  await bootstrap(env);
  const messages = (await env.db.prepare("SELECT * FROM outbox ORDER BY created_at DESC LIMIT 80").all<OutboxRow>()).results;
  return { messages };
}

export async function completeTask(env: AppEnv, taskId: string) {
  await bootstrap(env);
  await env.db.prepare("UPDATE owner_tasks SET status = ? WHERE id = ?").bind("done", taskId).run();
  return { ok: true };
}

export async function completeAlert(env: AppEnv, alertId: string) {
  await bootstrap(env);
  await env.db.prepare("UPDATE alerts SET status = ? WHERE id = ?").bind("done", alertId).run();
  return { ok: true };
}

export async function resetDemo(env: AppEnv) {
  await env.db.exec?.(SCHEMA);
  await migrate(env.db);
  await resetSeed(env.db);
}
