# Vouch — AI Review & Reputation Agent

Vouch is a review desk for small US contractors and local businesses. When a job is marked complete, Llama writes a short review request that points the customer to the Vouch rating page. Follow-ups go out on day 3 and day 7 unless the customer has already reviewed. A 4 or 5 star rating opens the business Google review page immediately. Vouch may copy a Llama draft to the clipboard when the browser allows it. The customer still publishes the review on Google. A 1 to 3 star rating opens private feedback for the owner, stores the customer's words unchanged, and creates an urgent alert plus a call task. The Google review link appears only after a 4 or 5 star tap.

**Live demo:** [https://review-reputation-agent.gurdian194.workers.dev](https://review-reputation-agent.gurdian194.workers.dev)

- Owner dashboard: [https://review-reputation-agent.gurdian194.workers.dev](https://review-reputation-agent.gurdian194.workers.dev)
- Sample rating page: [https://review-reputation-agent.gurdian194.workers.dev/feedback?token=maya-ellison](https://review-reputation-agent.gurdian194.workers.dev/feedback?token=maya-ellison)

Built by **Iker Gurdian**. Sibling projects: [Contractor AI Pipeline](https://github.com/gurdian194-web/contractor-ai-pipeline), [AI Collections Agent](https://github.com/gurdian194-web/ai-collections-agent), [AI Voice Receptionist](https://github.com/gurdian194-web/ai-voice-receptionist), and [Course Setter Agent](https://github.com/gurdian194-web/course-setter-agent).

## The problem

Remodeling shops finish the job and hope the customer remembers to leave a Google review. A happy customer stalls because they do not know what to write. A frustrated customer fills out a private form and never hears back. The public rating slips because nobody owns the follow-up.

Vouch asks every customer how the job went on one rating page, then routes the next step from that rating.

## How it works

Vouch keeps that path in one Worker:

1. **Ask after the job.** Marking a job complete writes a personalized email and SMS with the Vouch rating page link (`/feedback?token=...`). Follow-ups go out on day 3 and day 7. The sequence stops once a review is matched to that customer.
2. **Route the rating.** Before a star is chosen, the page asks only for a rating. A 4 or 5 star tap opens the Google review page right away, with no second click. Vouch can generate a Llama draft in the background and copy it if the browser allows. The customer publishes the review on Google. A 1 to 3 star tap opens private feedback: "Tell the owner directly, we'll make it right." Those notes are never rewritten and never auto-posted. The 1–3 star path does not mention Google.
3. **Recover the customer.** Private feedback creates an urgent owner alert and a "Call this customer" task with a Llama summary and a suggested recovery action. The inbox tracks new, contacted, and resolved, with owner notes.
4. **Read incoming reviews.** Paste or import Google reviews. Llama classifies sentiment and topics and drafts a public reply the owner can edit.
5. **Show the desk.** Rating trend, topics, private feedback count, recovered customers, and the share of 4–5 star ratings that clicked through to Google.

Demo mode logs every email and SMS to the outbox. Nothing is sent to a real inbox or phone.

## Rating flow

- Every completed job gets the same Vouch rating page link.
- The Google review link stays hidden until the customer taps 4 or 5 stars.
- A 4 or 5 star tap navigates to Google immediately. A draft may be copied in the background. The customer still publishes the review.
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

![Two-star private feedback](docs/screenshots/feedback-low-rating.png)

![Private feedback inbox](docs/screenshots/inbox.png)

![Demo outbox after review requests](docs/screenshots/outbox.png)

![Owner reply draft for a negative review](docs/screenshots/riley-reply.png)

## Stack

- TypeScript Cloudflare Worker with Hono
- SQLite Durable Object storage (`new_sqlite_classes`)
- Cloudflare Workers AI: `@cf/meta/llama-3.1-8b-instruct-fast`
- Tailwind dashboard and mobile rating page
- Vitest tests for the request sequence, rating flow, sentiment, metrics, security, and Durable Object storage

## Demo shop

The sample company is **Harbor & Pine Remodeling** in Seattle. Seed data includes 25 reviews, 10 completed jobs, private feedback in the inbox, and rating events for Google click-through.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run css
npx wrangler dev --local --port 8787
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787). A sample rating page: [http://127.0.0.1:8787/feedback?token=maya-ellison](http://127.0.0.1:8787/feedback?token=maya-ellison).

Local Wrangler stores the desk in a SQLite-backed Durable Object. Workers AI needs a Cloudflare login for live Llama; without the binding, the deterministic fallback still writes review requests, drafts, and recovery notes.

## Test

```bash
npm test
```

The suite covers the day 3 / day 7 request sequence, the rating flow, sentiment, dashboard metrics, request security, and Durable Object SQLite storage.

## Demo script

1. Open the dashboard and check rating trend, private feedback, recovered customers, and Google click-through.
2. Open Maya's rating page, confirm there is no Google link yet, tap 5 stars, and confirm the Google review page opens immediately.
3. Open another rating page, tap 2 stars, send private feedback, and confirm the owner alert. The 2-star path shows only the private note to the owner.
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
