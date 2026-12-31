import { id, nowIso, type SqlDb } from "./db";
import { addDays, todayUtc } from "./domain/dates";
import type { JobStatus, ReplyStatus, RequestStep, Sentiment, Topic } from "./domain/types";

export const COMPANY = {
  name: "Harbor & Pine Remodeling",
  owner: "Elena Voss",
  city: "Seattle, WA",
  from: "Vouch <reviews@harborandpine.example>",
  googleReviewUrl: "https://search.google.com/local/writereview?placeid=harbor-pine-seattle-demo",
};

interface SeedJob {
  customer: string;
  email: string;
  phone: string;
  job: string;
  status: JobStatus;
  completedOffset?: number;
  reviewed?: boolean;
  sentSteps?: RequestStep[];
  notes?: string;
}

interface SeedReview {
  author: string;
  rating: number;
  body: string;
  dayOffset: number;
  jobCustomer?: string;
  sentiment?: Sentiment;
  topics?: Topic[];
  summary?: string;
  replyDraft?: string;
  replyFinal?: string;
  replyStatus: ReplyStatus;
  analyzed?: boolean;
}

const JOBS: SeedJob[] = [
  { customer: "Maya Ellison", email: "maya.ellison@example.com", phone: "206-555-0142", job: "Hall bath retile", status: "completed", completedOffset: 0, sentSteps: [] },
  { customer: "Jonah Briggs", email: "jonah.briggs@example.com", phone: "206-555-0188", job: "Kitchen cabinet refresh", status: "completed", completedOffset: 0, sentSteps: [] },
  { customer: "Priya Raman", email: "priya.raman@example.com", phone: "425-555-0114", job: "Deck board replacement", status: "review_requested", completedOffset: -3, sentSteps: ["initial"] },
  { customer: "Cole Hartman", email: "cole.hartman@example.com", phone: "206-555-0160", job: "Laundry room build-out", status: "review_requested", completedOffset: -4, sentSteps: ["initial"] },
  { customer: "Aisha Rahman", email: "aisha.rahman@example.com", phone: "253-555-0191", job: "Primary closet remodel", status: "review_requested", completedOffset: -7, sentSteps: ["initial", "day_3"] },
  { customer: "Benito Cruz", email: "benito.cruz@example.com", phone: "206-555-0133", job: "Basement egress window", status: "review_requested", completedOffset: -8, sentSteps: ["initial", "day_3", "day_7"] },
  { customer: "Hannah Cole", email: "hannah.cole@example.com", phone: "425-555-0177", job: "Powder room refresh", status: "reviewed", completedOffset: -12, reviewed: true, sentSteps: ["initial"] },
  { customer: "Marcus Dean", email: "marcus.dean@example.com", phone: "206-555-0129", job: "Garage mudroom", status: "reviewed", completedOffset: -18, reviewed: true, sentSteps: ["initial", "day_3"] },
  { customer: "Lila Nguyen", email: "lila.nguyen@example.com", phone: "206-555-0155", job: "Cedar fence rebuild", status: "reviewed", completedOffset: -26, reviewed: true, sentSteps: ["initial"] },
  { customer: "Owen Patel", email: "owen.patel@example.com", phone: "425-555-0108", job: "Whole-house interior paint", status: "reviewed", completedOffset: -40, reviewed: true, sentSteps: ["initial", "day_3"] },
  { customer: "Sofia Alvarez", email: "sofia.alvarez@example.com", phone: "206-555-0194", job: "Kitchen island lighting", status: "in_progress", notes: "Tile delivery lands Thursday." },
  { customer: "Derek Shaw", email: "derek.shaw@example.com", phone: "253-555-0166", job: "Attic insulation and air seal", status: "scheduled" },
];

const REVIEWS: SeedReview[] = [
  { author: "Hannah Cole", rating: 5, body: "The powder room looks finished and the crew left the hallway cleaner than they found it. Elena kept us posted the whole week.", dayOffset: -10, jobCustomer: "Hannah Cole", sentiment: "positive", topics: ["quality", "communication", "cleanliness"], summary: "Happy powder-room customer praised finish, updates, and cleanup.", replyFinal: "Hannah, thank you. We are glad the powder room feels finished and that the crew left the hall tidy. Elena", replyStatus: "approved", analyzed: true },
  { author: "Marcus Dean", rating: 4, body: "Solid garage mudroom. A couple of trim pieces needed a second pass, and they came back the next morning.", dayOffset: -16, jobCustomer: "Marcus Dean", sentiment: "positive", topics: ["quality", "timeliness"], summary: "Positive mudroom review with a small trim callback.", replyFinal: "Marcus, thank you for the note. Glad we could come back the next morning on the trim. Elena", replyStatus: "approved", analyzed: true },
  { author: "Lila Nguyen", rating: 5, body: "Fence rebuild was on schedule and the price matched the quote. Yard was swept before they left.", dayOffset: -24, jobCustomer: "Lila Nguyen", sentiment: "positive", topics: ["timeliness", "price", "cleanliness"], summary: "Fence job praised for schedule, price, and cleanup.", replyFinal: "Lila, thank you. Matching the quote and leaving the yard clean is the standard we want on every fence. Elena", replyStatus: "approved", analyzed: true },
  { author: "Owen Patel", rating: 2, body: "Paint crew showed up late twice and left dust on the stair treads. Communication dropped after the first week.", dayOffset: -36, jobCustomer: "Owen Patel", sentiment: "negative", topics: ["timeliness", "cleanliness", "communication"], summary: "Negative paint review about lateness, dust, and communication.", replyDraft: "Owen, I am sorry the paint schedule slipped and that dust was left on the stairs. I will call you today so we can make this right. Elena Voss, Harbor & Pine Remodeling", replyStatus: "draft", analyzed: true },
  { author: "Nora Whitfield", rating: 5, body: "Beautiful tile work in the hall bath. Grout lines are even and the niche is exactly where we asked.", dayOffset: -5, sentiment: "positive", topics: ["quality"], summary: "Praised tile quality and layout.", replyStatus: "none", analyzed: true },
  { author: "Chris Lang", rating: 4, body: "Good communication on the kitchen timeline. Final invoice matched the bid.", dayOffset: -8, sentiment: "positive", topics: ["communication", "price"], summary: "Kitchen customer liked updates and a matching invoice.", replyStatus: "none", analyzed: true },
  { author: "Amelia Grant", rating: 3, body: "The work is fine, but we waited an extra week for the backsplash tile to arrive.", dayOffset: -11, sentiment: "neutral", topics: ["timeliness"], summary: "Neutral review about a tile delay.", replyDraft: "Amelia, thank you for the honest note. The extra week on the backsplash tile was on us to flag sooner. Elena", replyStatus: "draft", analyzed: true },
  { author: "Diego Morales", rating: 5, body: "Crew was polite, showed up on time, and the new deck boards feel solid.", dayOffset: -14, sentiment: "positive", topics: ["timeliness", "quality"], summary: "Deck customer praised punctuality and build quality.", replyStatus: "none", analyzed: true },
  { author: "Rebecca Lang", rating: 1, body: "Worst experience. They overcharged for a change order we never signed and stopped returning calls.", dayOffset: -19, sentiment: "negative", topics: ["price", "communication"], summary: "One-star review alleging an unsigned change order and missed calls.", replyStatus: "none", analyzed: false },
  { author: "Samir Kapoor", rating: 5, body: "Closet remodel looks custom. They protected the floors and cleaned every evening.", dayOffset: -21, sentiment: "positive", topics: ["quality", "cleanliness"], summary: "Closet job praised for finish and daily cleanup.", replyStatus: "none", analyzed: true },
  { author: "Jules Harper", rating: 4, body: "Friendly crew. One cabinet door needed adjustment after install, and they handled it.", dayOffset: -23, sentiment: "positive", topics: ["quality", "communication"], summary: "Cabinet install with a handled adjustment.", replyStatus: "none", analyzed: true },
  { author: "Tina Brooks", rating: 5, body: "Fair price for the laundry room and they finished two days early.", dayOffset: -27, sentiment: "positive", topics: ["price", "timeliness"], summary: "Laundry room finished early at a fair price.", replyStatus: "none", analyzed: true },
  { author: "Pauline Ortiz", rating: 2, body: "The grout is uneven in two corners and nobody called back after I emailed photos.", dayOffset: -29, sentiment: "negative", topics: ["quality", "communication"], summary: "Negative review about uneven grout and no callback.", replyStatus: "none", analyzed: false },
  { author: "Andre Miles", rating: 5, body: "Elena explained every step. Jobsite stayed tidy even with two kids at home.", dayOffset: -32, sentiment: "positive", topics: ["communication", "cleanliness"], summary: "Praised communication and a tidy jobsite.", replyStatus: "approved", replyFinal: "Andre, thank you. Keeping the house livable while we work is a big part of the job. Elena", analyzed: true },
  { author: "Keisha Boone", rating: 4, body: "Quality is high. The quote was a bit higher than another bid, but the finish justified it.", dayOffset: -35, sentiment: "positive", topics: ["quality", "price"], summary: "Higher price accepted because of finish quality.", replyStatus: "none", analyzed: true },
  { author: "Victor Hale", rating: 3, body: "Average experience. Work looks okay, communication was slow mid-project.", dayOffset: -38, sentiment: "neutral", topics: ["quality", "communication"], summary: "Neutral review citing slow mid-project updates.", replyStatus: "none", analyzed: true },
  { author: "Mina Cho", rating: 5, body: "They rebuilt the garden beds and hauled every scrap. Neighbors asked for the company name.", dayOffset: -42, sentiment: "positive", topics: ["cleanliness", "quality"], summary: "Garden work praised for haul-away and finish.", replyStatus: "none", analyzed: true },
  { author: "Robert Kim", rating: 4, body: "On time most days. Punch list was closed within the week.", dayOffset: -46, sentiment: "positive", topics: ["timeliness"], summary: "Mostly on time with a closed punch list.", replyStatus: "none", analyzed: true },
  { author: "Elena Ruiz", rating: 5, body: "Clear written quote, no surprise charges, and the bath fan is quiet.", dayOffset: -50, sentiment: "positive", topics: ["price", "quality"], summary: "Clear quote and a quiet bath fan install.", replyStatus: "none", analyzed: true },
  { author: "Gabe Sutton", rating: 2, body: "Paint color was wrong on the first coat and the crew argued about it in the driveway.", dayOffset: -54, sentiment: "negative", topics: ["quality", "communication"], summary: "Negative paint review about color and a driveway argument.", replyDraft: "Gabe, I am sorry the first coat was the wrong color and that the conversation in the driveway felt dismissive. I will call you to set a correction. Elena", replyStatus: "draft", analyzed: true },
  { author: "Holly Brennan", rating: 5, body: "Showed up when they said they would. Floors were covered and the dust was gone by Friday.", dayOffset: -58, sentiment: "positive", topics: ["timeliness", "cleanliness"], summary: "Punctual crew with covered floors and Friday cleanup.", replyStatus: "none", analyzed: true },
  { author: "Nate Feldman", rating: 4, body: "Good craftsmanship on the built-ins. Took a little longer than the original schedule.", dayOffset: -63, sentiment: "positive", topics: ["quality", "timeliness"], summary: "Built-ins praised, schedule ran a bit long.", replyStatus: "none", analyzed: true },
  { author: "Ivy Chen", rating: 5, body: "Honest about what the old plaster could take. No upsell, just a clean repair.", dayOffset: -70, sentiment: "positive", topics: ["price", "quality", "communication"], summary: "Honest plaster repair with no upsell.", replyStatus: "none", analyzed: true },
  { author: "Omar Haddad", rating: 1, body: "Left a mess in the garage, missed two scheduled days, and the invoice was higher than the quote.", dayOffset: -76, sentiment: "negative", topics: ["cleanliness", "timeliness", "price"], summary: "One-star review about mess, missed days, and a higher invoice.", replyStatus: "none", analyzed: false },
  { author: "Claire Donovan", rating: 5, body: "The team treated our 1920s house carefully. Trim matches, and they texted photos each afternoon.", dayOffset: -84, sentiment: "positive", topics: ["quality", "communication", "cleanliness"], summary: "Careful historic-home work with daily photo updates.", replyStatus: "approved", replyFinal: "Claire, thank you. Matching the old trim and sending afternoon photos is how we like to work in older houses. Elena", analyzed: true },
];

function tokenFor(customer: string): string {
  return customer.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function seedJobCount(): number {
  return JOBS.length;
}

export function seedCompletedJobCount(): number {
  return JOBS.filter((job) => job.status === "completed" || job.status === "review_requested" || job.status === "reviewed").length;
}

export function seedReviewCount(): number {
  return REVIEWS.length;
}

export async function ensureSeeded(db: SqlDb, today = todayUtc()): Promise<void> {
  const existing = await db.prepare("SELECT COUNT(*) AS count FROM jobs").first<{ count: number }>();
  if ((existing?.count ?? 0) > 0) return;
  await seedDemo(db, today);
}

export async function resetDemo(db: SqlDb, today = todayUtc()): Promise<void> {
  await db.prepare("DELETE FROM outbox").run();
  await db.prepare("DELETE FROM owner_tasks").run();
  await db.prepare("DELETE FROM alerts").run();
  await db.prepare("DELETE FROM feedback").run();
  await db.prepare("DELETE FROM rating_events").run();
  await db.prepare("DELETE FROM reviews").run();
  await db.prepare("DELETE FROM review_requests").run();
  await db.prepare("DELETE FROM jobs").run();
  await db.prepare("DELETE FROM settings").run();
  await seedDemo(db, today);
}

export async function seedDemo(db: SqlDb, today = todayUtc()): Promise<void> {
  const created = nowIso();
  await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").bind("company", COMPANY.name).run();
  await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").bind("owner", COMPANY.owner).run();
  await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").bind("google_review_url", COMPANY.googleReviewUrl).run();
  await db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").bind("seeded_on", today).run();

  const jobIds = new Map<string, string>();

  for (const row of JOBS) {
    const jobId = id();
    jobIds.set(row.customer, jobId);
    const completedAt = row.completedOffset === undefined ? null : `${addDays(today, row.completedOffset)}T17:00:00.000Z`;
    const reviewedAt = row.reviewed ? `${addDays(today, (row.completedOffset ?? 0) + 2)}T19:00:00.000Z` : null;
    await db.prepare(
      `INSERT INTO jobs (
        id, customer_name, customer_email, customer_phone, job, status, completed_at, reviewed_at, review_id,
        feedback_token, last_request_step, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      jobId,
      row.customer,
      row.email,
      row.phone,
      row.job,
      row.status,
      completedAt,
      reviewedAt,
      null,
      tokenFor(row.customer),
      row.sentSteps?.at(-1) ?? null,
      row.notes ?? null,
      created,
      created,
    ).run();

    for (const step of row.sentSteps ?? []) {
      const sentDay = addDays(today, (row.completedOffset ?? 0) + (step === "initial" ? 0 : step === "day_3" ? 3 : 7));
      await db.prepare(
        `INSERT INTO review_requests (id, job_id, step, channel, subject, body, llm_source, sent_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        id(),
        jobId,
        step,
        "email",
        `Review request for ${row.job}`,
        `Seeded ${step} request for ${row.customer}. Tell us how the job went: /feedback?token=${tokenFor(row.customer)}`,
        "seed",
        `${sentDay}T16:00:00.000Z`,
      ).run();
    }
  }

  for (const row of REVIEWS) {
    const reviewId = id();
    const jobId = row.jobCustomer ? jobIds.get(row.jobCustomer) ?? null : null;
    const reviewedAt = `${addDays(today, row.dayOffset)}T18:30:00.000Z`;
    await db.prepare(
      `INSERT INTO reviews (
        id, job_id, author, rating, body, source, reviewed_at, sentiment, topics, summary,
        reply_draft, reply_final, reply_status, llm_source, analyzed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      reviewId,
      jobId,
      row.author,
      row.rating,
      row.body,
      "google",
      reviewedAt,
      row.analyzed ? row.sentiment ?? null : null,
      row.analyzed ? JSON.stringify(row.topics ?? []) : null,
      row.analyzed ? row.summary ?? null : null,
      row.replyDraft ?? null,
      row.replyFinal ?? null,
      row.replyStatus,
      row.analyzed ? "seed" : null,
      row.analyzed ? reviewedAt : null,
      reviewedAt,
    ).run();

    if (jobId && row.jobCustomer) {
      await db.prepare("UPDATE jobs SET review_id = ?, reviewed_at = COALESCE(reviewed_at, ?), status = ? WHERE id = ?")
        .bind(reviewId, reviewedAt, "reviewed", jobId).run();
    }

    if (row.rating <= 2 && row.analyzed) {
      await db.prepare(
        `INSERT INTO owner_tasks (id, job_id, review_id, customer_name, title, reason, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(id(), jobId, reviewId, row.author, `Call ${row.author}`, row.summary ?? row.body, "open", reviewedAt).run();
    }
  }

  const owen = REVIEWS.find((review) => review.author === "Owen Patel");
  if (owen) {
    await db.prepare(
      `INSERT INTO alerts (id, job_id, review_id, customer_name, title, body, severity, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id(),
      jobIds.get("Owen Patel") ?? null,
      null,
      "Owen Patel",
      "Negative review needs a call",
      owen.body,
      "urgent",
      "open",
      `${addDays(today, owen.dayOffset)}T18:40:00.000Z`,
    ).run();
  }

  const coleId = jobIds.get("Cole Hartman");
  if (coleId) {
    const created = `${addDays(today, -1)}T15:10:00.000Z`;
    const comment = "The crew was late two mornings and the paint on the trim is uneven.";
    await db.prepare(
      `INSERT INTO feedback (id, job_id, rating, comment, status, notes, summary, recovery_action, llm_source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id(),
      coleId,
      2,
      comment,
      "new",
      null,
      "Cole Hartman reported late arrivals and uneven trim paint.",
      "Call Cole today and offer a return visit to correct the trim.",
      "seed",
      created,
      created,
    ).run();
    await db.prepare(
      `INSERT INTO alerts (id, job_id, review_id, customer_name, title, body, severity, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id(), coleId, null, "Cole Hartman", "Urgent: 2-star private feedback from Cole Hartman", comment, "urgent", "open", created).run();
    await db.prepare(
      `INSERT INTO owner_tasks (id, job_id, review_id, customer_name, title, reason, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id(), coleId, null, "Cole Hartman", "Call Cole Hartman", "Call Cole today and offer a return visit to correct the trim.", "open", created).run();
  }

  const resolvedJob = jobIds.get("Owen Patel");
  if (resolvedJob) {
    const created = `${addDays(today, -8)}T16:00:00.000Z`;
    await db.prepare(
      `INSERT INTO feedback (id, job_id, rating, comment, status, notes, summary, recovery_action, llm_source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      id(),
      resolvedJob,
      1,
      "Nobody called back after the leak showed up.",
      "resolved",
      "Elena called the same day and the crew returned.",
      "Owen Patel said nobody called back after a leak.",
      "Call Owen and schedule a return visit.",
      "seed",
      created,
      created,
    ).run();
  }

  const mayaId = jobIds.get("Maya Ellison");
  if (mayaId) {
    await db.prepare(
      "INSERT INTO rating_events (id, job_id, rating, comment, draft, google_clicked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(id(), mayaId, 5, "The bath looks great.", "The hall bath looks great and the crew was careful.", 1, `${addDays(today, -3)}T18:00:00.000Z`).run();
    await db.prepare(
      "INSERT INTO rating_events (id, job_id, rating, comment, draft, google_clicked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind(id(), mayaId, 4, "Good work overall.", "Good work overall on the hall bath.", 0, `${addDays(today, -2)}T18:00:00.000Z`).run();
  }
}
