import { describe, expect, it } from "vitest";
import { clickThroughRate, isLowRating, parseRating, publicReviewAccess, ratingRoute } from "../src/domain/feedback";
import { fallbackEmail, sanitizeCopy } from "../src/domain/copy";
import type { Job } from "../src/domain/types";

const job: Job = {
  id: "job-1",
  customer_name: "Maya Ellison",
  customer_email: "maya.ellison@example.com",
  customer_phone: "206-555-0142",
  job: "Hall bath retile",
  status: "completed",
  completed_at: "2026-12-31T17:00:00.000Z",
  reviewed_at: null,
  review_id: null,
  feedback_token: "maya-ellison",
  last_request_step: null,
  notes: null,
  created_at: "2026-12-20T00:00:00.000Z",
  updated_at: "2026-12-31T17:00:00.000Z",
};

describe("ethical feedback page", () => {
  it("treats 1 to 3 stars as a low rating that opens private feedback", () => {
    expect(isLowRating(1)).toBe(true);
    expect(isLowRating(3)).toBe(true);
    expect(isLowRating(4)).toBe(false);
    expect(parseRating("2")).toBe(2);
    expect(() => parseRating(0)).toThrow(/1 to 5/);
  });

  it("routes 4 and 5 stars to Google and 1 to 3 stars to private feedback", () => {
    expect(ratingRoute(5)).toBe("google");
    expect(ratingRoute(4)).toBe("google");
    expect(ratingRoute(3)).toBe("private");
    expect(ratingRoute(1)).toBe("private");
    expect(clickThroughRate(2, 1)).toBe(50);
  });

  it("always returns the public Google review link", () => {
    const access = publicReviewAccess("https://search.google.com/local/writereview?placeid=demo");
    expect(access.gated).toBe(false);
    expect(access.googleReviewUrl).toContain("https://");
  });

  it("keeps the Google review link in every request and rejects gating copy", () => {
    const reviewUrl = "https://search.google.com/local/writereview?placeid=demo";
    const fallback = fallbackEmail(job, "initial", "Harbor & Pine Remodeling", reviewUrl, "https://example.com/feedback.html?token=maya");
    expect(fallback).toContain(reviewUrl);
    expect(sanitizeCopy("Thanks, only if you're happy leave a review at " + reviewUrl, fallback, reviewUrl)).toBe(fallback);
    expect(sanitizeCopy("Hi Maya, a Google review helps: " + reviewUrl + " and you can also write us privately.", fallback, reviewUrl)).toContain(reviewUrl);
    expect(sanitizeCopy("Hi Maya, thank you for trusting Harbor & Pine with the hall bath. A short Google review would help other homeowners nearby.", fallback, reviewUrl)).toContain(reviewUrl);
  });
});
