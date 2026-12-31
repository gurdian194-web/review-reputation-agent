export const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  job TEXT NOT NULL,
  status TEXT NOT NULL,
  completed_at TEXT,
  reviewed_at TEXT,
  review_id TEXT,
  feedback_token TEXT NOT NULL UNIQUE,
  last_request_step TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS review_requests (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  step TEXT NOT NULL,
  channel TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  llm_source TEXT NOT NULL,
  sent_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  reviewed_at TEXT NOT NULL,
  sentiment TEXT,
  topics TEXT,
  summary TEXT,
  reply_draft TEXT,
  reply_final TEXT,
  reply_status TEXT NOT NULL,
  llm_source TEXT,
  analyzed_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  summary TEXT,
  recovery_action TEXT,
  llm_source TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS rating_events (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT,
  draft TEXT,
  google_clicked INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  review_id TEXT,
  customer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS owner_tasks (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  review_id TEXT,
  customer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  job_id TEXT,
  channel TEXT NOT NULL,
  to_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  provider TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
CREATE INDEX IF NOT EXISTS idx_jobs_token ON jobs(feedback_token);
CREATE INDEX IF NOT EXISTS idx_requests_job ON review_requests(job_id, step);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating, reviewed_at);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(reply_status, analyzed_at);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status, created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON owner_tasks(status, created_at);
CREATE INDEX IF NOT EXISTS idx_outbox_created ON outbox(created_at);
CREATE INDEX IF NOT EXISTS idx_rating_events_job ON rating_events(job_id, created_at);
`;
