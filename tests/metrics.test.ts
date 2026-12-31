import { describe, expect, it } from "vitest";
import { averageRating, conversionRate, ratingTrend, reviewVelocity, sentimentByTopic } from "../src/domain/metrics";
import type { Review } from "../src/domain/types";

describe("reputation metrics", () => {
  it("averages ratings to one decimal", () => {
    expect(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 2 }])).toBe(3.7);
  });

  it("builds a monthly rating trend", () => {
    const trend = ratingTrend([
      { rating: 5, reviewed_at: "2026-11-02T00:00:00.000Z" },
      { rating: 3, reviewed_at: "2026-11-20T00:00:00.000Z" },
      { rating: 4, reviewed_at: "2026-12-04T00:00:00.000Z" },
    ]);
    expect(trend).toEqual([
      { month: "2026-11", average: 4, count: 2 },
      { month: "2026-12", average: 4, count: 1 },
    ]);
  });

  it("counts review velocity and request conversion", () => {
    expect(reviewVelocity([
      { reviewed_at: "2026-12-20T00:00:00.000Z" },
      { reviewed_at: "2026-10-01T00:00:00.000Z" },
    ], "2026-12-31", 30)).toBe(1);
    expect(conversionRate(8, 2)).toBe(25);
  });

  it("rolls sentiment up by topic", () => {
    const reviews = [
      { topics: ["quality", "price"], sentiment: "positive" },
      { topics: ["quality"], sentiment: "negative" },
    ] as Review[];
    const quality = sentimentByTopic(reviews).find((row) => row.topic === "quality");
    expect(quality).toEqual({ topic: "quality", positive: 1, neutral: 0, negative: 1 });
  });
});
