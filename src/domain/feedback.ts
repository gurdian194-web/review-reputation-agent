export const LOW_RATING_MAX = 3;
export const FEEDBACK_STATUSES = ["new", "contacted", "resolved"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export function isLowRating(rating: number): boolean {
  return rating >= 1 && rating <= LOW_RATING_MAX;
}

export function isHighRating(rating: number): boolean {
  return rating >= 4 && rating <= 5;
}

export function ratingRoute(rating: number): "private" | "google" {
  return isLowRating(rating) ? "private" : "google";
}

export function parseRating(value: unknown): number {
  const rating = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Choose a rating from 1 to 5.");
  }
  return rating;
}

export function isFeedbackStatus(value: string): value is FeedbackStatus {
  return (FEEDBACK_STATUSES as readonly string[]).includes(value);
}

export function publicReviewAccess(
  googleReviewUrl: string,
  rating?: number | null,
): { showGoogle: true; googleReviewUrl: string } | { showGoogle: false } {
  if (rating != null && isHighRating(rating)) {
    return { showGoogle: true, googleReviewUrl };
  }
  return { showGoogle: false };
}

export function clickThroughRate(highRatings: number, googleClicks: number): number {
  if (highRatings <= 0) return 0;
  return Math.round((googleClicks / highRatings) * 1000) / 10;
}
