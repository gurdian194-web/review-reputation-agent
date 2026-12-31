import { describe, expect, it } from "vitest";
import { analyzeReviewHeuristic, isNegativeReview, parseAnalysis, topicsFromText } from "../src/domain/sentiment";

describe("review classification", () => {
  it("tags price, timeliness, and cleanliness from a one-star review", () => {
    const topics = topicsFromText("Left a mess, missed two scheduled days, and the invoice was higher than the quote.");
    expect(topics).toEqual(expect.arrayContaining(["cleanliness", "timeliness", "price"]));
  });

  it("marks a two-star review as negative", () => {
    const analysis = analyzeReviewHeuristic(2, "Paint crew showed up late twice and left dust on the stairs.");
    expect(analysis.sentiment).toBe("negative");
    expect(analysis.topics).toEqual(expect.arrayContaining(["timeliness", "cleanliness"]));
    expect(isNegativeReview(2, analysis.sentiment)).toBe(true);
  });

  it("parses Llama JSON and falls back when the payload is junk", () => {
    const fallback = analyzeReviewHeuristic(5, "Beautiful tile work.");
    const parsed = parseAnalysis('{"sentiment":"positive","topics":["quality","communication"],"summary":"Happy tile customer."}', fallback);
    expect(parsed).toEqual({
      sentiment: "positive",
      topics: ["quality", "communication"],
      summary: "Happy tile customer.",
    });
    expect(parseAnalysis("not json", fallback)).toEqual(fallback);
  });
});
