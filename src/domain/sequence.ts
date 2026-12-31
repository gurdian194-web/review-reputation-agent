import { addDays } from "./dates";
import type { Job, RequestStep } from "./types";

export interface SequenceStep {
  id: RequestStep;
  offsetDays: number;
  label: string;
}

export const SEQUENCE: SequenceStep[] = [
  { id: "initial", offsetDays: 0, label: "Job complete" },
  { id: "day_3", offsetDays: 3, label: "Day 3 follow-up" },
  { id: "day_7", offsetDays: 7, label: "Day 7 follow-up" },
];

export function completedDate(job: Job): string | null {
  return job.completed_at ? job.completed_at.slice(0, 10) : null;
}

export function stepDate(job: Job, step: SequenceStep): string | null {
  const start = completedDate(job);
  return start ? addDays(start, step.offsetDays) : null;
}

export function requestsStopped(job: Job): boolean {
  return job.status === "reviewed" || Boolean(job.reviewed_at) || Boolean(job.review_id);
}

export function dueSteps(job: Job, today: string, sentSteps: Iterable<string>): SequenceStep[] {
  if (requestsStopped(job)) return [];
  if (job.status !== "completed" && job.status !== "review_requested") return [];
  const start = completedDate(job);
  if (!start) return [];
  const sent = new Set(sentSteps);
  return SEQUENCE.filter((step) => today >= addDays(start, step.offsetDays) && !sent.has(step.id));
}

export function nextDueStep(job: Job, today: string, sentSteps: Iterable<string>): SequenceStep | null {
  return dueSteps(job, today, sentSteps)[0] ?? null;
}

export function upcomingStep(job: Job, today: string, sentSteps: Iterable<string>): SequenceStep | null {
  if (requestsStopped(job)) return null;
  const start = completedDate(job);
  if (!start) return null;
  const sent = new Set(sentSteps);
  return SEQUENCE.find((step) => !sent.has(step.id) && addDays(start, step.offsetDays) >= today) ?? null;
}
