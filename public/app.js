const state = {
  view: "dashboard",
  data: null,
};

const titles = {
  dashboard: "Dashboard",
  inbox: "Private inbox",
  jobs: "Jobs",
  reviews: "Reviews",
  alerts: "Alerts",
  outbox: "Outbox",
  import: "Import review",
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || ""), window.location.origin);
    if ((url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) return url.href;
  } catch {
    return "";
  }
  return "";
}

async function api(path, options) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Request failed");
  return payload;
}

function setStatus(text) {
  document.getElementById("status").textContent = text;
}

async function load() {
  state.data = await api("/api/dashboard");
  render();
  setStatus(`${state.data.metrics.reviewCount} reviews · ${state.data.llm} · demo outbox`);
}

function renderMetrics() {
  const m = state.data.metrics;
  const cards = [
    ["Average rating", m.averageRating.toFixed(1)],
    ["Private feedback", m.privateFeedback],
    ["Recovered customers", m.recoveredCustomers],
    ["4–5★ to Google", `${m.googleClickThrough}%`],
    ["Reviews in 30 days", m.velocity30],
    ["Request conversion", `${m.conversion}%`],
    ["Pending replies", m.pendingReplies],
    ["Open alerts", m.alertCount],
  ];
  document.getElementById("metrics").innerHTML = cards.map(([label, value]) => `
    <article class="glass rise rounded-2xl p-4">
      <p class="text-[11px] uppercase tracking-[0.16em] text-[#9aa3b5]">${escapeHtml(label)}</p>
      <p class="mt-2 text-3xl font-semibold tracking-tight">${escapeHtml(value)}</p>
    </article>
  `).join("");
}

function stars(rating) {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function renderTrend() {
  const points = state.data.trend;
  if (!points.length) return `<p class="text-sm text-[#9aa3b5]">No reviews yet. Imported reviews will draw the trend.</p>`;
  const width = 520;
  const height = 180;
  const pad = 18;
  const coords = points.map((point, index) => {
    const x = pad + (index * (width - pad * 2)) / Math.max(points.length - 1, 1);
    const y = height - pad - ((point.average - 1) / 4) * (height - pad * 2);
    return [x, y, point];
  });
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${coords.at(-1)[0].toFixed(1)},${height - pad} L${coords[0][0].toFixed(1)},${height - pad} Z`;
  return `
    <svg viewBox="0 0 ${width} ${height}" class="h-44 w-full" role="img" aria-label="Average rating trend">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#8b9cff" stop-opacity="0.35" />
          <stop offset="100%" stop-color="#8b9cff" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path class="chart-fill" d="${area}"></path>
      <path class="chart-line" d="${line}"></path>
      ${coords.map(([x, y, point]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#c7d2fe"><title>${escapeHtml(point.month)} · ${escapeHtml(point.average)}</title></circle>`).join("")}
    </svg>
    <div class="mt-2 flex justify-between text-[11px] text-[#9aa3b5]">
      <span>${escapeHtml(points[0].month)}</span>
      <span>${escapeHtml(points.at(-1).month)}</span>
    </div>
  `;
}

function renderTopics() {
  const rows = state.data.topics;
  if (!rows.length) return `<p class="text-sm text-[#9aa3b5]">Topics appear after reviews are analyzed.</p>`;
  const max = Math.max(1, ...rows.map((row) => row.positive + row.neutral + row.negative));
  return `
    <div class="space-y-3">
      ${rows.map((row) => {
        const total = row.positive + row.neutral + row.negative;
        return `
          <div>
            <div class="mb-1 flex justify-between text-sm">
              <span class="capitalize">${escapeHtml(row.topic)}</span>
              <span class="text-[#9aa3b5]">${total}</span>
            </div>
            <div class="flex h-2 overflow-hidden rounded-full bg-white/5">
              <span class="bg-emerald-400/80" style="width:${(row.positive / max) * 100}%"></span>
              <span class="bg-amber-300/80" style="width:${(row.neutral / max) * 100}%"></span>
              <span class="bg-rose-400/80" style="width:${(row.negative / max) * 100}%"></span>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function renderDashboard() {
  const pending = state.data.reviews.filter((review) => review.reply_status !== "approved").slice(0, 5);
  return `
    <div class="grid gap-4 xl:grid-cols-2">
      <article class="glass rise rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Rating trend</h3>
        <div class="mt-4">${renderTrend()}</div>
      </article>
      <article class="glass rise rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Topics</h3>
        <div class="mt-4">${renderTopics()}</div>
      </article>
      <article class="glass rise rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Pending replies</h3>
        <ul class="mt-3 space-y-3">
          ${pending.map((review) => `
            <li>
              <button class="review-open text-left" data-id="${escapeHtml(review.id)}">
                <span class="font-medium">${escapeHtml(review.author)}</span>
                <span class="text-amber-200"> ${stars(review.rating)}</span>
                <p class="text-sm text-[#9aa3b5]">${escapeHtml(review.body)}</p>
              </button>
            </li>
          `).join("") || `<li class="text-sm text-[#9aa3b5]">No pending replies.</li>`}
        </ul>
      </article>
      <article class="glass rise rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Needs a call</h3>
        <ul class="mt-3 space-y-3">
          ${state.data.alerts.slice(0, 5).map((alert) => `
            <li>
              <p class="font-medium">${escapeHtml(alert.title)}</p>
              <p class="text-sm text-[#9aa3b5]">${escapeHtml(alert.body)}</p>
            </li>
          `).join("") || `<li class="text-sm text-[#9aa3b5]">No open alerts.</li>`}
        </ul>
      </article>
    </div>
  `;
}

function renderInbox() {
  const items = state.data.feedback || [];
  if (!items.length) {
    return `<div class="glass rounded-2xl p-8 text-center text-[#9aa3b5]">No private feedback yet. A 1–3 star note will land here.</div>`;
  }
  return `
    <div class="space-y-3">
      ${items.map((item) => `
        <article class="glass rise rounded-2xl p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium">${escapeHtml(item.customer_name)} · ${escapeHtml(item.rating)} stars</p>
            <span class="rounded-full border border-white/10 px-2 py-1 text-xs uppercase tracking-[0.14em] text-indigo-200">${escapeHtml(item.status)}</span>
          </div>
          <p class="mt-2 text-sm text-[#9aa3b5]">${escapeHtml(item.job)}</p>
          <p class="mt-3 whitespace-pre-wrap">${escapeHtml(item.comment || "")}</p>
          <p class="mt-3 text-sm text-[#c5cbe0]">${escapeHtml(item.summary || "")}</p>
          <p class="mt-1 text-sm text-indigo-200">${escapeHtml(item.recovery_action || "")}</p>
          <label class="mt-4 block text-sm">Owner notes
            <textarea class="inbox-notes mt-1 w-full rounded-xl p-3" rows="2" data-id="${escapeHtml(item.id)}">${escapeHtml(item.notes || "")}</textarea>
          </label>
          <div class="mt-3 flex flex-wrap gap-2">
            <button class="inbox-status rounded-xl border border-white/10 px-3 py-2 text-sm" data-id="${escapeHtml(item.id)}" data-status="contacted">Mark contacted</button>
            <button class="inbox-status btn btn-primary rounded-xl px-3 py-2 text-sm font-medium" data-id="${escapeHtml(item.id)}" data-status="resolved">Resolve</button>
          </div>
        </article>
      `).join("")}
    </div>
  `;
}

function renderJobs() {
  return `
    <div class="glass mb-4 rounded-2xl p-5">
      <h3 class="text-xl font-semibold tracking-tight">Add a job</h3>
      <form id="job-form" class="mt-3 grid gap-3 md:grid-cols-2">
        <input name="customer" class="rounded-xl p-2" placeholder="Customer name" required />
        <input name="email" class="rounded-xl p-2" placeholder="Email" required />
        <input name="phone" class="rounded-xl p-2" placeholder="Phone" required />
        <input name="job" class="rounded-xl p-2" placeholder="Job" required />
        <button class="btn btn-primary rounded-xl px-4 py-2 font-medium md:col-span-2" type="submit">Save job</button>
      </form>
    </div>
    <div class="glass overflow-x-auto rounded-2xl">
      <table class="w-full text-left text-sm">
        <thead><tr class="text-[#9aa3b5]"><th class="p-3">Customer</th><th>Job</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${state.data.jobs.map((job) => `
            <tr class="border-t border-white/10">
              <td class="p-3">${escapeHtml(job.customer_name)}</td>
              <td>${escapeHtml(job.job)}</td>
              <td>${escapeHtml(job.status.replaceAll("_", " "))}</td>
              <td class="p-3 text-right">
                ${job.status === "scheduled" || job.status === "in_progress" ? `<button class="complete-job rounded-lg bg-white/10 px-3 py-1" data-id="${escapeHtml(job.id)}">Mark complete</button>` : ""}
                <a class="ml-2 text-indigo-200" href="${escapeHtml(safeHttpUrl(job.feedbackUrl))}">Feedback page</a>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderReviews() {
  if (!state.data.reviews.length) return `<div class="glass rounded-2xl p-8 text-center text-[#9aa3b5]">No reviews imported yet.</div>`;
  return `
    <div class="space-y-3">
      ${state.data.reviews.map((review) => `
        <article class="glass rise rounded-2xl p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium">${escapeHtml(review.author)} <span class="text-amber-200">${stars(review.rating)}</span></p>
            <p class="text-xs uppercase tracking-[0.14em] text-[#9aa3b5]">${escapeHtml(review.sentiment || "unanalyzed")} · ${escapeHtml(review.reply_status)}</p>
          </div>
          <p class="mt-2 text-sm">${escapeHtml(review.body)}</p>
          <p class="mt-2 text-xs text-[#9aa3b5]">${escapeHtml((review.topics || []).join(", ") || "Topics pending")}</p>
          ${review.reply_draft || review.reply_final ? `<p class="mt-3 rounded-xl bg-white/5 p-3 text-sm">${escapeHtml(review.reply_final || review.reply_draft)}</p>` : ""}
          <button class="review-open mt-3 rounded-lg border border-white/10 px-3 py-1 text-sm" data-id="${escapeHtml(review.id)}">Open reply</button>
        </article>
      `).join("")}
    </div>
  `;
}

function renderAlerts() {
  return `
    <div class="grid gap-4 xl:grid-cols-2">
      <article class="glass rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Urgent alerts</h3>
        <ul class="mt-3 space-y-3">
          ${state.data.alerts.map((alert) => `
            <li class="rounded-xl bg-white/5 p-3">
              <p class="font-medium">${escapeHtml(alert.title)}</p>
              <p class="whitespace-pre-wrap text-sm text-[#9aa3b5]">${escapeHtml(alert.body)}</p>
              <button class="alert-done mt-2 text-sm text-indigo-200" data-id="${escapeHtml(alert.id)}">Mark handled</button>
            </li>
          `).join("") || `<li class="text-sm text-[#9aa3b5]">No open alerts.</li>`}
        </ul>
      </article>
      <article class="glass rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Call list</h3>
        <ul class="mt-3 space-y-3">
          ${state.data.tasks.map((task) => `
            <li class="rounded-xl bg-white/5 p-3">
              <p class="font-medium">${escapeHtml(task.title)}</p>
              <p class="text-sm text-[#9aa3b5]">${escapeHtml(task.reason)}</p>
              <button class="task-done mt-2 text-sm text-indigo-200" data-id="${escapeHtml(task.id)}">Mark called</button>
            </li>
          `).join("") || `<li class="text-sm text-[#9aa3b5]">No open calls.</li>`}
        </ul>
      </article>
    </div>
  `;
}

function renderOutbox() {
  if (!state.data.outbox.length) return `<div class="glass rounded-2xl p-8 text-center text-[#9aa3b5]">No messages yet. Run today's requests to fill the demo outbox.</div>`;
  return `
    <div class="space-y-3">
      ${state.data.outbox.map((message) => `
        <article class="glass rise rounded-2xl p-4">
          <p class="text-xs uppercase tracking-[0.14em] text-[#9aa3b5]">${escapeHtml(message.channel)} · ${escapeHtml(message.provider)}</p>
          <p class="font-medium">${escapeHtml(message.subject)}</p>
          <p class="text-sm text-[#9aa3b5]">To ${escapeHtml(message.to_addr)}</p>
          <pre class="mt-2 whitespace-pre-wrap text-sm">${escapeHtml(message.body)}</pre>
        </article>
      `).join("")}
    </div>
  `;
}

function renderImport() {
  return `
    <div class="grid gap-4 xl:grid-cols-2">
      <form id="review-form" class="glass rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Paste a Google review</h3>
        <input name="author" class="mt-3 w-full rounded-xl p-2" placeholder="Reviewer name" required />
        <input name="rating" type="number" min="1" max="5" class="mt-3 w-full rounded-xl p-2" placeholder="Rating 1-5" required />
        <textarea name="body" class="mt-3 w-full rounded-xl p-2" rows="5" placeholder="Review text" required></textarea>
        <button class="btn btn-primary mt-3 rounded-xl px-4 py-2 font-medium" type="submit">Save review</button>
      </form>
      <form id="csv-form" class="glass rounded-2xl p-5">
        <h3 class="text-xl font-semibold tracking-tight">Import CSV</h3>
        <p class="mt-2 text-sm text-[#9aa3b5]">Header: author,rating,body</p>
        <textarea name="csv" class="mt-3 w-full rounded-xl p-2" rows="8" placeholder="author,rating,body"></textarea>
        <button class="btn btn-primary mt-3 rounded-xl px-4 py-2 font-medium" type="submit">Import reviews</button>
      </form>
    </div>
  `;
}

function render() {
  document.getElementById("view-title").textContent = titles[state.view];
  document.querySelectorAll(".nav-btn").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === state.view);
  });
  renderMetrics();
  const view = document.getElementById("view");
  if (state.view === "dashboard") view.innerHTML = renderDashboard();
  if (state.view === "inbox") view.innerHTML = renderInbox();
  if (state.view === "jobs") view.innerHTML = renderJobs();
  if (state.view === "reviews") view.innerHTML = renderReviews();
  if (state.view === "alerts") view.innerHTML = renderAlerts();
  if (state.view === "outbox") view.innerHTML = renderOutbox();
  if (state.view === "import") view.innerHTML = renderImport();
  bindView();
}

function openReview(id) {
  const review = state.data.reviews.find((item) => item.id === id);
  if (!review) return;
  const drawer = document.getElementById("drawer");
  drawer.classList.remove("hidden");
  drawer.innerHTML = `
    <button id="close-drawer" class="text-sm text-indigo-200">Close</button>
    <h3 class="mt-3 text-3xl font-semibold tracking-tight">${escapeHtml(review.author)}</h3>
    <p class="mt-1 text-amber-200">${stars(review.rating)}</p>
    <p class="mt-3">${escapeHtml(review.body)}</p>
    <p class="mt-3 text-sm text-[#9aa3b5]">${escapeHtml(review.summary || "Not analyzed yet.")}</p>
    <label class="mt-4 block text-sm">Public reply
      <textarea id="reply-text" class="mt-1 w-full rounded-xl p-3" rows="6">${escapeHtml(review.reply_final || review.reply_draft || "")}</textarea>
    </label>
    <button id="approve-reply" class="btn btn-primary mt-3 rounded-xl px-4 py-2 font-medium" data-id="${escapeHtml(review.id)}">Approve reply</button>
  `;
  document.getElementById("close-drawer").onclick = () => drawer.classList.add("hidden");
  document.getElementById("approve-reply").onclick = async () => {
    try {
      await api(`/api/reviews/${review.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: document.getElementById("reply-text").value }),
      });
      drawer.classList.add("hidden");
      await load();
      setStatus("Reply approved.");
    } catch (error) {
      setStatus(error.message);
    }
  };
}

function bindView() {
  document.querySelectorAll(".review-open").forEach((button) => {
    button.onclick = () => openReview(button.dataset.id);
  });
  document.querySelectorAll(".complete-job").forEach((button) => {
    button.onclick = async () => {
      try {
        setStatus("Writing the review request…");
        const result = await api(`/api/jobs/${button.dataset.id}/complete`, { method: "POST" });
        await load();
        setStatus(result.request ? `Request written by ${result.request.source}.` : "Job marked complete.");
      } catch (error) {
        setStatus(error.message);
      }
    };
  });
  document.querySelectorAll(".task-done").forEach((button) => {
    button.onclick = async () => {
      await api(`/api/tasks/${button.dataset.id}/done`, { method: "POST" });
      await load();
    };
  });
  document.querySelectorAll(".alert-done").forEach((button) => {
    button.onclick = async () => {
      await api(`/api/alerts/${button.dataset.id}/done`, { method: "POST" });
      await load();
    };
  });
  document.querySelectorAll(".inbox-status").forEach((button) => {
    button.onclick = async () => {
      const notes = document.querySelector(`.inbox-notes[data-id="${button.dataset.id}"]`)?.value || "";
      try {
        await api(`/api/inbox/${button.dataset.id}`, {
          method: "POST",
          body: JSON.stringify({ status: button.dataset.status, notes }),
        });
        await load();
        state.view = "inbox";
        render();
        setStatus(button.dataset.status === "resolved" ? "Customer marked recovered." : "Marked contacted.");
      } catch (error) {
        setStatus(error.message);
      }
    };
  });
  const jobForm = document.getElementById("job-form");
  if (jobForm) {
    jobForm.onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(jobForm);
      try {
        await api("/api/jobs", {
          method: "POST",
          body: JSON.stringify(Object.fromEntries(form.entries())),
        });
        await load();
      } catch (error) {
        setStatus(error.message);
      }
    };
  }
  const reviewForm = document.getElementById("review-form");
  if (reviewForm) {
    reviewForm.onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(reviewForm);
      try {
        await api("/api/reviews", {
          method: "POST",
          body: JSON.stringify({
            author: form.get("author"),
            rating: Number(form.get("rating")),
            body: form.get("body"),
          }),
        });
        state.view = "reviews";
        await load();
        setStatus("Review saved. Analyze new reviews to draft a reply.");
      } catch (error) {
        setStatus(error.message);
      }
    };
  }
  const csvForm = document.getElementById("csv-form");
  if (csvForm) {
    csvForm.onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(csvForm);
      try {
        const result = await api("/api/reviews/import", {
          method: "POST",
          body: JSON.stringify({ csv: form.get("csv") }),
        });
        await load();
        setStatus(`Imported ${result.imported} reviews.`);
      } catch (error) {
        setStatus(error.message);
      }
    };
  }
}

async function runRequests() {
  try {
    setStatus("Writing today's review requests…");
    const result = await api("/api/jobs/requests", { method: "POST" });
    state.view = "outbox";
    await load();
    const sources = [...new Set(result.generated.map((item) => item.source))].join(", ") || "none";
    setStatus(`Wrote ${result.count} requests · ${sources}`);
  } catch (error) {
    setStatus(error.message);
  }
}

async function analyzeNew() {
  try {
    setStatus("Analyzing new reviews with Llama…");
    const result = await api("/api/reviews/analyze", { method: "POST" });
    state.view = "reviews";
    await load();
    const sources = [...new Set(result.analyzed.map((item) => item.source))].join(", ") || "none";
    setStatus(`Analyzed ${result.count} reviews · ${sources}`);
  } catch (error) {
    setStatus(error.message);
  }
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    state.view = button.dataset.view;
    if (state.data) render();
  });
});

document.getElementById("run-requests")?.addEventListener("click", runRequests);
document.getElementById("run-requests-mobile")?.addEventListener("click", runRequests);
document.getElementById("analyze-reviews")?.addEventListener("click", analyzeNew);
document.getElementById("analyze-reviews-mobile")?.addEventListener("click", analyzeNew);
document.getElementById("reset-demo")?.addEventListener("click", async () => {
  await api("/api/demo/reset", { method: "POST" });
  await load();
  setStatus("Sample shop restored.");
});

load().catch((error) => setStatus(error.message));
