import { isSentiment, isTopic, TOPICS, type Sentiment, type Topic } from "./types";

export interface ReviewAnalysis {
  sentiment: Sentiment;
  topics: Topic[];
  summary: string;
}

const TOPIC_PATTERNS: Record<Topic, RegExp> = {
  price: /\b(price|priced|pricing|cost|expensive|cheap|quote|bid|invoice|overcharged|value|budget)\b/i,
  timeliness: /\b(late|delay|delayed|on time|schedule|scheduled|timeline|waited|punctual|showed up|no[- ]show)\b/i,
  quality: /\b(quality|craft|finish|workmanship|tile|grout|paint|leak| crooked|uneven|beautiful|sloppy|redo)\b/i,
  communication: /\b(communicat|call|called|text|email|update|responsive|ignored|ghost|explained|returned)\b/i,
  cleanliness: /\b(clean|cleaned|mess|dust|debris|tidy|sweep|trash|jobsite|footprint)\b/i,
};

export function topicsFromText(text: string): Topic[] {
  return TOPICS.filter((topic) => TOPIC_PATTERNS[topic].test(text));
}

export function sentimentFromRating(rating: number, text: string): Sentiment {
  const body = text.toLowerCase();
  if (rating <= 2 || /\b(terrible|awful|horrible|never again|scam|worst|angry|disappointed)\b/.test(body)) {
    return "negative";
  }
  if (rating >= 4 && !/\b(but|however|except|late|mess|rude)\b/.test(body)) return "positive";
  if (rating >= 4) return "positive";
  if (rating === 3) return "neutral";
  return "negative";
}

export function analyzeReviewHeuristic(rating: number, body: string): ReviewAnalysis {
  const topics = topicsFromText(body);
  const sentiment = sentimentFromRating(rating, body);
  const topicLabel = topics.length ? topics.join(", ") : "the overall job";
  return {
    sentiment,
    topics: topics.length ? topics : ["quality"],
    summary: `${rating}-star review is ${sentiment} and mentions ${topicLabel}.`,
  };
}

export function parseAnalysis(raw: string, fallback: ReviewAnalysis): ReviewAnalysis {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return fallback;
  try {
    const parsed = JSON.parse(match[0]) as { sentiment?: unknown; topics?: unknown; summary?: unknown };
    const sentiment = typeof parsed.sentiment === "string" ? parsed.sentiment.trim().toLowerCase() : "";
    if (!isSentiment(sentiment)) return fallback;
    const topics = Array.isArray(parsed.topics)
      ? parsed.topics
        .map((topic) => String(topic).trim().toLowerCase())
        .filter(isTopic)
      : fallback.topics;
    const summary = typeof parsed.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 240)
      : fallback.summary;
    return {
      sentiment,
      topics: topics.length ? [...new Set(topics)] : fallback.topics,
      summary,
    };
  } catch {
    return fallback;
  }
}

export function isNegativeReview(rating: number, sentiment: Sentiment | null): boolean {
  return rating <= 2 || sentiment === "negative";
}
