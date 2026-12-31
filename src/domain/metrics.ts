import { daysBetween, monthKey } from "./dates";
import type { Review, Topic } from "./types";
import { TOPICS } from "./types";

export interface RatingTrendPoint {
  month: string;
  average: number;
  count: number;
}

export interface TopicSentiment {
  topic: Topic;
  positive: number;
  neutral: number;
  negative: number;
}

export function averageRating(reviews: Array<{ rating: number }>): number {
  if (!reviews.length) return 0;
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return Math.round((total / reviews.length) * 10) / 10;
}

export function ratingTrend(reviews: Array<{ rating: number; reviewed_at: string }>): RatingTrendPoint[] {
  const buckets = new Map<string, { total: number; count: number }>();
  for (const review of reviews) {
    const month = monthKey(review.reviewed_at.slice(0, 10));
    const current = buckets.get(month) ?? { total: 0, count: 0 };
    current.total += review.rating;
    current.count += 1;
    buckets.set(month, current);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, value]) => ({
      month,
      average: Math.round((value.total / value.count) * 10) / 10,
      count: value.count,
    }));
}

export function reviewVelocity(reviews: Array<{ reviewed_at: string }>, today: string, windowDays = 30): number {
  return reviews.filter((review) => {
    const age = daysBetween(review.reviewed_at.slice(0, 10), today);
    return age >= 0 && age < windowDays;
  }).length;
}

export function conversionRate(requestCount: number, reviewedAfterRequest: number): number {
  if (requestCount <= 0) return 0;
  return Math.round((reviewedAfterRequest / requestCount) * 1000) / 10;
}

export function sentimentByTopic(reviews: Review[]): TopicSentiment[] {
  return TOPICS.map((topic) => {
    const row: TopicSentiment = { topic, positive: 0, neutral: 0, negative: 0 };
    for (const review of reviews) {
      if (!review.topics.includes(topic) || !review.sentiment) continue;
      row[review.sentiment] += 1;
    }
    return row;
  });
}
