import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clickThroughRate, isLowRating, parseRating, publicReviewAccess, ratingRoute } from "../src/domain/feedback";
import { fallbackEmail, fallbackSms, sanitizeCopy } from "../src/domain/copy";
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

describe("rating page", () => {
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

  it("returns the Google review link only for 4 and 5 star ratings", () => {
    const url = "https://search.google.com/local/writereview?placeid=demo";
    expect(publicReviewAccess(url)).toEqual({ showGoogle: false });
    expect(publicReviewAccess(url, 2)).toEqual({ showGoogle: false });
    expect(publicReviewAccess(url, 3)).toEqual({ showGoogle: false });
    expect(publicReviewAccess(url, 4)).toEqual({ showGoogle: true, googleReviewUrl: url });
    expect(publicReviewAccess(url, 5).googleReviewUrl).toBe(url);
  });

  it("sends review requests to the Vouch rating page", () => {
    const feedbackUrl = "https://example.com/feedback?token=maya";
    const reviewUrl = "https://search.google.com/local/writereview?placeid=demo";
    const email = fallbackEmail(job, "initial", "Harbor & Pine Remodeling", feedbackUrl);
    const sms = fallbackSms(job, "initial", "Harbor & Pine Remodeling", feedbackUrl);
    expect(email).toContain(feedbackUrl);
    expect(email).not.toContain(reviewUrl);
    expect(email.toLowerCase()).not.toContain("google");
    expect(sms).toContain(feedbackUrl);
    expect(sms).not.toContain(reviewUrl);
    expect(sanitizeCopy("Thanks, only if you're happy leave a review at " + feedbackUrl, email, feedbackUrl)).toBe(email);
    expect(sanitizeCopy("Hi Maya, a Google review helps: " + reviewUrl, email, feedbackUrl)).toBe(email);
    expect(sanitizeCopy("Hi Maya, thank you for trusting Harbor & Pine with the hall bath. Tell us how it went.", email, feedbackUrl)).toContain(feedbackUrl);
  });

  it("keeps Google markup off the unrated and low-rating paths", () => {
    const html = readFileSync(new URL("../public/feedback.html", import.meta.url), "utf8");
    const js = readFileSync(new URL("../public/feedback.js", import.meta.url), "utf8");
    expect(html).not.toContain("google-link-low");
    expect(html).not.toContain("Or leave a public review on Google");
    expect(html).not.toContain("A public Google review is always available");
    expect(html).toContain("Tell the owner directly, we'll make it right");
    expect(html).toContain('id="google-link"');
    expect(html).toContain('id="high-panel"');
    expect(html).toContain("Opening Google");
    expect(html).not.toContain("Copy and open Google");
    expect(html).not.toContain("Write my review draft");
    expect(js).toContain("value <= 3");
    expect(js).toContain("?rating=${value}");
    expect(js).toContain("Opening Google");
    expect(js).toContain("window.location.assign(page.googleReviewUrl)");
    expect(js).not.toContain("Copy and open Google");
    expect(js).not.toContain("A public Google review stays available");
    expect(js).not.toContain("search.google.com/local/writereview");
  });

  it("opens Google immediately after a 4 or 5 star tap", () => {
    const js = readFileSync(new URL("../public/feedback.js", import.meta.url), "utf8");
    const highRatingBlock = js.slice(js.indexOf("low.classList.add(\"hidden\")"));
    expect(highRatingBlock).toContain("Opening Google");
    expect(highRatingBlock).toContain("?rating=${value}");
    expect(highRatingBlock).toContain("openGoogleReview()");
    expect(highRatingBlock).toContain("/draft");
    expect(js).toContain("function openGoogleReview()");
    expect(js).toContain("navigator.clipboard");
    expect(js).toContain("if (value <= 3)");
    expect(js).toContain("private-form");
    expect(js).not.toContain("googleapis.com/google/reviews");
  });
});
