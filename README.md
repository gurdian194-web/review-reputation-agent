# Vouch — AI Review & Reputation Agent

Vouch is a review desk for small US contractors and local businesses. When a job is marked complete, Llama writes a short review request with the shop's Google review link. Follow-ups go out on day 3 and day 7 unless the customer has already reviewed. A 4 or 5 star rating helps the customer turn a short note into a review draft they can edit, copy, and paste on Google themselves. A 1 to 3 star rating opens private feedback for the owner, stores the customer's words unchanged, and creates an urgent alert plus a call task. The public Google review link stays on the page for every rating.

**Live demo:** [https://review-reputation-agent.gurdian194.workers.dev](https://review-reputation-agent.gurdian194.workers.dev)

- Owner dashboard: [https://review-reputation-agent.gurdian194.workers.dev](https://review-reputation-agent.gurdian194.workers.dev)
- Sample rating page: [https://review-reputation-agent.gurdian194.workers.dev/feedback.html?token=maya-ellison](https://review-reputation-agent.gurdian194.workers.dev/feedback.html?token=maya-ellison)

Built by **Iker Gurdian**. Sibling projects: [Contractor AI Pipeline](https://github.com/gurdian194-web/contractor-ai-pipeline), [AI Collections Agent](https://github.com/gurdian194-web/ai-collections-agent), [AI Voice Receptionist](https://github.com/gurdian194-web/ai-voice-receptionist), and [Course Setter Agent](https://github.com/gurdian194-web/course-setter-agent).

## The problem

Remodeling shops finish the job and hope the customer remembers to leave a Google review. A happy customer stalls because they do not know what to write. A frustrated customer fills out a private form and never hears back. The public rating slips because nobody owns the follow-up.

Review gating makes that worse. Hiding the Google link from unhappy customers violates Google's review policies and trains the public rating to look better than the work. Vouch asks every customer, keeps the Google link visible, and routes low ratings to a private recovery path the owner can actually work.

## How it works

Vouch keeps that path in one Worker:

1. **Ask after the job.** Marking a job complete writes a personalized email and SMS with the Google review link. Follow-ups go out on day 3 and day 7. The sequence stops once a review is matched to that customer.
2. **Route the rating without hiding Google.** A 4 or 5 star tap offers a Llama draft in the customer's own words. The customer edits it, Vouch copies it, and the Google review page opens. The customer publishes the review. A 1 to 3 star tap makes private feedback the main path: "Tell the owner directly, we'll make it right." Those notes are never rewritten and never auto-posted. A visible link, "Or leave a public review on Google," stays on the page.
3. **Recover the customer.** Private feedback creates an urgent owner alert and a "Call this customer" task with a Llama summary and a suggested recovery action. The inbox tracks new, contacted, and resolved, with owner notes.
4. **Read incoming reviews.** Paste or import Google reviews. Llama classifies sentiment and topics and drafts a public reply the owner can edit.
5. **Show the desk.** Rating trend, topics, private feedback count, recovered customers, and the share of 4–5 star ratings that clicked through to Google.

Demo mode logs every email and SMS to the outbox. Nothing is sent to a real inbox or phone.

## Compliant rating flow

Google asks businesses to solicit reviews from every customer and to keep the public review path available. Vouch follows that rule:

- Every completed job gets the same public Google review link, including customers who later tap 1–3 stars.
- High ratings can get a draft. The customer still writes, edits, copies, and publishes the review.
- Low ratings open private feedback first, stored exactly as the customer wrote it.
- The owner recovers the job by calling. Vouch never posts a review on the customer's behalf.

## Architecture

```mermaid
flowchart LR
  Owner[Vouch dashboard] --> API[Cloudflare Worker API]
  Customer[Rating page] --> API
  Cron[Daily cron] --> API
  API --> DO[(SQLite Durable Object)]
  API --> AI[Workers AI Llama 3.1]
  API --> Fallback[Deterministic fallback]
  API --> Outbox[Demo outbox]
```

The live Worker stores the desk in a SQLite-backed Durable Object (`ReviewStore`). It does not use D1. Copy, drafts, and recovery notes use `@cf/meta/llama-3.1-8b-instruct-fast`. A deterministic template takes over if the model is unavailable.

## Screenshots

![Vouch dashboard](docs/screenshots/dashboard.png)

![Five-star review draft](docs/screenshots/five-star-draft.png)

![Two-star private feedback with the Google link still visible](docs/screenshots/feedback-low-rating.png)

![Private feedback inbox](docs/screenshots/inbox.png)

![Demo outbox after review requests](docs/screenshots/outbox.png)

![Owner reply draft for a negative review](docs/screenshots/riley-reply.png)

## Stack

- TypeScript Cloudflare Worker with Hono
- SQLite Durable Object storage (`new_sqlite_classes`)
- Cloudflare Workers AI: `@cf/meta/llama-3.1-8b-instruct-fast`
- Tailwind dashboard and mobile rating page
- Vitest: 27 tests for the request sequence, rating flow, sentiment, metrics, security, and Durable Object storage

## Demo shop

The sample company is **Harbor & Pine Remodeling** in Seattle. Seed data includes 25 reviews, 10 completed jobs, private feedback in the inbox, and rating events for Google click-through.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run css
npx wrangler dev --local --port 8787
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787). A sample rating page: [http://127.0.0.1:8787/feedback.html?token=maya-ellison](http://127.0.0.1:8787/feedback.html?token=maya-ellison).

Local Wrangler stores the desk in a SQLite-backed Durable Object. Workers AI needs a Cloudflare login for live Llama; without the binding, the deterministic fallback still writes review requests, drafts, and recovery notes.

## Test

```bash
npm test
```

The suite covers the day 3 / day 7 request sequence, the compliant rating flow, sentiment, dashboard metrics, request security, and Durable Object SQLite storage.

## Demo script

1. Open the dashboard and check rating trend, private feedback, recovered customers, and Google click-through.
2. Open Maya's rating page, tap 5 stars, write a short note, and generate a draft. Copy it and confirm the Google link opens.
3. Open another rating page, tap 2 stars, send private feedback, and confirm the owner alert. The Google link stays visible.
4. In the private inbox, add a note and resolve the item.
5. Use **Reset sample data** to restore the seeded shop.

## Configuration

Copy `.env.example` to `.dev.vars` for local secrets. Do not commit real keys.

| Name | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Optional. Sends real email through Resend when demo mode is off. |
| `EMAIL_FROM` | Optional from-address for Cloudflare Email Sending. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM` | Optional. Sends real SMS when demo mode is off. |
| `LLM_MODEL` | Workers AI model id. Default `@cf/meta/llama-3.1-8b-instruct-fast`. |
| `DEMO_MODE` | Set in `wrangler.jsonc`. Email and SMS stay in the outbox while this is true. |

`wrangler.jsonc` keeps the Worker name `review-reputation-agent` and the AI, Durable Object, assets, and cron bindings. It does not include account IDs or API tokens.

## Deploy

```bash
npm run deploy
```

The default deploy stores the desk in the `ReviewStore` Durable Object with SQLite. It does not create or modify a D1 database.

The Worker serves the dashboard, rating page, review inbox, outbox, and the daily request cron. Copy calls `@cf/meta/llama-3.1-8b-instruct-fast` through the Workers AI binding.

Health check: `GET /api/health` reports `durable-object-sqlite` and the active LLM, email, and SMS providers.

## Project layout

```
src/domain/        request sequence, rating flow, sentiment, metrics, copy
src/providers/     LLM, email, and SMS interfaces
src/app.ts         review-desk use cases
src/index.ts       Worker routes and cron
src/storage/       Durable Object SQLite store
public/            dashboard and mobile rating page
migrations/        SQL schema used by the Durable Object
tests/             sequence, feedback, sentiment, metrics, security, storage
docs/screenshots/  dashboard, rating flow, inbox, outbox, and reply drafts
```

## Author

Iker Gurdian

## License

MIT. See [LICENSE](LICENSE).
