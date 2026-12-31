import { describe, expect, it } from "vitest";
import { dueSteps, nextDueStep, requestsStopped } from "../src/domain/sequence";
import type { Job } from "../src/domain/types";

function job(overrides: Partial<Job> = {}): Job {
  return {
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
    ...overrides,
  };
}

describe("review request sequence", () => {
  it("asks for a review on the day the job is completed", () => {
    expect(nextDueStep(job(), "2026-12-31", [])?.id).toBe("initial");
  });

  it("sends the day 3 follow-up after the first request", () => {
    const followUp = job({ status: "review_requested", completed_at: "2026-12-28T17:00:00.000Z" });
    expect(dueSteps(followUp, "2026-12-31", ["initial"]).map((step) => step.id)).toEqual(["day_3"]);
  });

  it("sends the day 7 follow-up after the day 3 note", () => {
    const followUp = job({ status: "review_requested", completed_at: "2026-12-24T17:00:00.000Z" });
    expect(nextDueStep(followUp, "2026-12-31", ["initial", "day_3"])?.id).toBe("day_7");
  });

  it("stops the sequence once the customer has reviewed", () => {
    const reviewed = job({ status: "reviewed", reviewed_at: "2026-12-30T00:00:00.000Z", review_id: "rev-1" });
    expect(requestsStopped(reviewed)).toBe(true);
    expect(nextDueStep(reviewed, "2026-12-31", ["initial"])).toBeNull();
  });
});
