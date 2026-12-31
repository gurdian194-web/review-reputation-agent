import type { Job, RequestStep, Review, Sentiment, Topic } from "./types";

const GATING_RE = /\b(only if you(?:'re| are) happy|if you(?:'re| are) satisfied|do not leave a review|don't leave a review|private(?:ly)? instead of google)\b/i;

export function firstName(fullName: string): string {
  return fullName.split(" ")[0] ?? fullName;
}

export function requestSubject(job: Job, step: RequestStep, company: string): string {
  if (step === "initial") return `How did the ${job.job} turn out?`;
  if (step === "day_3") return `A quick follow-up from ${company}`;
  return `Still happy to hear how the ${job.job} went`;
}

export function fallbackEmail(job: Job, step: RequestStep, company: string, reviewUrl: string, feedbackUrl: string): string {
  const name = firstName(job.customer_name);
  const openings: Record<RequestStep, string> = {
    initial: `Hi ${name}, thank you for trusting ${company} with the ${job.job}.`,
    day_3: `Hi ${name}, I wanted to follow up on the ${job.job} we finished for you.`,
    day_7: `Hi ${name}, one last note about the ${job.job}. We would still value your honest feedback.`,
  };
  return [
    openings[step],
    `If you have a minute, a Google review helps other homeowners find a local crew: ${reviewUrl}`,
    `You can also tell us privately how it went, whatever your rating: ${feedbackUrl}`,
    `Thank you,\n${company}`,
    `Sent with Vouch`,
  ].join("\n\n");
}

export function fallbackSms(job: Job, step: RequestStep, company: string, reviewUrl: string): string {
  const name = firstName(job.customer_name);
  if (step === "initial") {
    return `Hi ${name}, thanks for choosing ${company} for the ${job.job}. A Google review helps a local shop: ${reviewUrl}`;
  }
  if (step === "day_3") {
    return `Hi ${name}, following up from ${company} on the ${job.job}. Your Google review is welcome here: ${reviewUrl}`;
  }
  return `Hi ${name}, last note from ${company}. If you want to share how the ${job.job} went: ${reviewUrl}`;
}

export function sanitizeCopy(text: string, fallback: string, requiredLink: string): string {
  let cleaned = text.replace(/^["']|["']$/g, "").trim();
  if (cleaned.length < 40 || GATING_RE.test(cleaned)) return fallback;
  if (!cleaned.includes(requiredLink)) cleaned = `${cleaned}\n\n${requiredLink}`;
  return cleaned.slice(0, 1200);
}

export function fallbackReply(review: Review, company: string, owner: string): string {
  const name = firstName(review.author);
  if (review.rating <= 2 || review.sentiment === "negative") {
    return `Hi ${name}, thank you for telling us this. I am sorry the ${review.topics[0] ?? "job"} fell short of what you expected. I will call you personally so we can make it right.\n\n${owner}\n${company}`;
  }
  if (review.rating === 3 || review.sentiment === "neutral") {
    return `Hi ${name}, thank you for the honest review. I appreciate the detail and I will use it with the crew. If anything still needs attention, please call the shop and ask for me.\n\n${owner}\n${company}`;
  }
  return `Hi ${name}, thank you for the kind words. We are glad the work felt solid, and we appreciate you recommending ${company}.\n\n${owner}\n${company}`;
}

const ARGUMENT_RE = /\b(you are wrong|you're wrong|that is not true|that's not true|we have records|agreed upon|never happened)\b/i;

export function sanitizeReply(text: string, fallback: string): string {
  const cleaned = text.replace(/^["']|["']$/g, "").trim();
  if (cleaned.length < 30 || GATING_RE.test(cleaned) || ARGUMENT_RE.test(cleaned)) return fallback;
  return cleaned.slice(0, 900);
}

export function requestPrompt(job: Job, step: RequestStep, company: string, reviewUrl: string, feedbackUrl: string, channel: "email" | "sms"): string {
  return [
    `Write a short ${channel} review request from ${company}. Body only.`,
    `Customer: ${job.customer_name}. Job: ${job.job}. Sequence step: ${step}.`,
    `Include this Google review link exactly: ${reviewUrl}`,
    channel === "email" ? `Also include this private feedback page, available to every customer: ${feedbackUrl}` : "Keep the SMS under 280 characters.",
    `Every customer may leave a public Google review. Never say the review link is only for happy customers.`,
    `Tone: warm, local, and brief. Sign off with the company name.`,
  ].join(" ");
}

export function analysisPrompt(review: Review): string {
  return [
    `Classify this Google review for a US remodeling contractor.`,
    `Return JSON only with keys sentiment, topics, summary.`,
    `sentiment must be positive, neutral, or negative.`,
    `topics is an array using only: price, timeliness, quality, communication, cleanliness.`,
    `Rating: ${review.rating}. Author: ${review.author}. Review: ${review.body}`,
  ].join(" ");
}

export function fallbackReviewDraft(job: Job, rating: number, comment: string, company: string): string {
  const detail = comment.trim().replace(/[.!?]+$/, "") || `the ${job.job}`;
  if (rating >= 5) {
    return `The ${job.job} turned out really well. ${detail}. The crew from ${company} was easy to work with, and I would hire them again.`;
  }
  return `We hired ${company} for the ${job.job}. ${detail}. Overall it was a good experience and I would recommend them.`;
}

export function sanitizeDraft(text: string, fallback: string): string {
  let cleaned = text.replace(/```[\s\S]*?```/g, (block) => block.replace(/```(?:\w+)?/g, "")).trim();
  cleaned = cleaned.replace(/^(here(?:'s| is) (?:a |the )?(?:review )?draft:?\s*)/i, "").replace(/^["']|["']$/g, "").trim();
  if (cleaned.length < 24 || GATING_RE.test(cleaned)) return fallback;
  return cleaned.slice(0, 700);
}

export function draftPrompt(job: Job, rating: number, comment: string, company: string): string {
  return [
    `Rewrite the customer's short note as a Google review draft in the customer's own words.`,
    `Customer: ${job.customer_name}. Job: ${job.job}. Company: ${company}. Rating: ${rating} stars.`,
    `Customer note: ${comment.trim() || "(no extra detail)"}`,
    `Keep their meaning. Do not invent facts, prices, or promises. First person. Under 70 words.`,
    `Return only the review text. The customer will edit and publish it themselves.`,
  ].join(" ");
}

export function fallbackRecovery(jobName: string, comment: string): { summary: string; recovery: string } {
  return {
    summary: comment.trim()
      ? `Customer reported a problem on the ${jobName}: ${comment.trim().slice(0, 180)}`
      : `Customer left a low rating on the ${jobName} and asked the owner to follow up.`,
    recovery: `Call the customer today, acknowledge the specific issue, and offer a time to inspect the ${jobName} and make it right.`,
  };
}

export function recoveryPrompt(jobName: string, customer: string, rating: number, comment: string): string {
  return [
    `A customer left private feedback. Return JSON only with keys summary and recovery.`,
    `Customer: ${customer}. Job: ${jobName}. Rating: ${rating}.`,
    `Their words, do not rewrite them in the summary beyond a short paraphrase: ${comment}`,
    `summary is one sentence for the owner. recovery is one concrete next action, usually a call and a fix.`,
  ].join(" ");
}

export function parseRecovery(raw: string, fallback: { summary: string; recovery: string }): { summary: string; recovery: string } {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return fallback;
  try {
    const parsed = JSON.parse(match[0]) as { summary?: unknown; recovery?: unknown };
    const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim().slice(0, 240) : fallback.summary;
    const recovery = typeof parsed.recovery === "string" && parsed.recovery.trim() ? parsed.recovery.trim().slice(0, 280) : fallback.recovery;
    return { summary, recovery };
  } catch {
    return fallback;
  }
}

export function replyPrompt(review: Review, company: string, owner: string, sentiment: Sentiment, topics: Topic[]): string {
  return [
    `Draft a professional public reply in the owner's voice.`,
    `Owner: ${owner}. Company: ${company}.`,
    `Reviewer: ${review.author}. Rating: ${review.rating}. Sentiment: ${sentiment}. Topics: ${topics.join(", ") || "general"}.`,
    `Review text: ${review.body}`,
    `Thank them, address the specific job details, and invite a call if the review is negative.`,
    `Never dispute the customer's facts in public and never say the customer is wrong.`,
    `Do not offer a refund in public. Do not argue. Keep it under 80 words.`,
  ].join(" ");
}
