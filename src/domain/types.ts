export const TOPICS = ["price", "timeliness", "quality", "communication", "cleanliness"] as const;
export type Topic = (typeof TOPICS)[number];

export const SENTIMENTS = ["positive", "neutral", "negative"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const JOB_STATUSES = ["scheduled", "in_progress", "completed", "review_requested", "reviewed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const REQUEST_STEPS = ["initial", "day_3", "day_7"] as const;
export type RequestStep = (typeof REQUEST_STEPS)[number];

export type ReplyStatus = "none" | "draft" | "approved";
export type Channel = "email" | "sms";

export interface Job {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  job: string;
  status: JobStatus;
  completed_at: string | null;
  reviewed_at: string | null;
  review_id: string | null;
  feedback_token: string;
  last_request_step: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  job_id: string | null;
  author: string;
  rating: number;
  body: string;
  source: string;
  reviewed_at: string;
  sentiment: Sentiment | null;
  topics: Topic[];
  summary: string | null;
  reply_draft: string | null;
  reply_final: string | null;
  reply_status: ReplyStatus;
  llm_source: string | null;
  analyzed_at: string | null;
  created_at: string;
}

export function isTopic(value: string): value is Topic {
  return (TOPICS as readonly string[]).includes(value);
}

export function isSentiment(value: string): value is Sentiment {
  return (SENTIMENTS as readonly string[]).includes(value);
}

export function isJobStatus(value: string): value is JobStatus {
  return (JOB_STATUSES as readonly string[]).includes(value);
}

export function isRequestStep(value: string): value is RequestStep {
  return (REQUEST_STEPS as readonly string[]).includes(value);
}
