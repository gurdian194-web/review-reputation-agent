const state = {
  view: "dashboard",
  data: null,
  reviewFilter: "all",
  mailId: null,
  error: null,
};

const titles = {
  dashboard: "Overview",
  inbox: "Private inbox",
  jobs: "Jobs",
  reviews: "Reviews",
  alerts: "Alerts & calls",
  outbox: "Outbox",
  import: "Import reviews",
};

const VIEW_ORDER = ["dashboard", "inbox", "reviews", "jobs", "alerts", "outbox", "import"];
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Icons (custom, 24px grid, 1.6 stroke) ---------- */
const ICON_PATHS = {
  overview: '<path d="M12 19 6 5"/><path d="M12 19l6-14"/><circle cx="12" cy="19" r="1.6"/>',
  inbox: '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/><path d="M15.5 15.5h2"/>',
  reviews: '<path d="m12 4.5 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.8l5-.7z"/>',
  jobs: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v8.5h11V10"/><path d="m9.5 14.5 1.8 1.8 3.4-3.6"/>',
  alerts: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10.5 20.5h3"/>',
  outbox: '<path d="M20.5 3.5 3.5 10.6l6.8 2.6 2.6 6.8z"/><path d="m10.3 13.2 4.4-4.4"/>',
  import: '<path d="M12 4v10"/><path d="m8 10.5 4 3.8 4-3.8"/><path d="M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>',
  send: '<path d="M4 12h12"/><path d="m12 6 6 6-6 6"/>',
  spark: '<path d="M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4"/><path d="m12 9 1.1 1.9L15 12l-1.9 1.1L12 15l-1.1-1.9L9 12l1.9-1.1z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m19.5 19.5-4-4"/>',
  theme: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15a7.5 7.5 0 0 0 0-15z" fill="currentColor" stroke="none"/>',
  menu: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  phone: '<path d="M7.2 4.5h2.6l1.4 3.8-1.9 1.3a9 9 0 0 0 5.1 5.1l1.3-1.9 3.8 1.4v2.6a1.8 1.8 0 0 1-2 1.8A14.5 14.5 0 0 1 5.4 6.5a1.8 1.8 0 0 1 1.8-2z"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  external: '<path d="M13.5 5.5h5v5"/><path d="m18.5 5.5-8 8"/><path d="M16.5 14v4.5h-11v-11H10"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4.5V8h3.5"/>',
  plus: '<path d="M12 5.5v13M5.5 12h13"/>',
  alert: '<path d="M12 4.5 3.5 19h17z"/><path d="M12 10v4"/><circle cx="12" cy="16.6" r=".6"/>',
};

function icon(name, extra = "") {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${ICON_PATHS[name] || ""}</svg>`;
}

function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((slot) => {
    if (slot.dataset.ready) return;
    slot.outerHTML = icon(slot.dataset.icon);
  });
}

/* ---------- Helpers ---------- */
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

function initials(name) {
  return String(name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function relDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function monthLabel(key) {
  const [year, month] = String(key).split("-").map(Number);
  if (!year || !month) return String(key);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

function starRow(rating, size = 12) {
  const star = (on) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path class="${on ? "on" : "off"}" d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z"/></svg>`;
  return `<span class="stars" role="img" aria-label="${rating} out of 5 stars">${[1, 2, 3, 4, 5].map((n) => star(n <= rating)).join("")}</span>`;
}

/* ---------- Network + feedback ---------- */
let inflight = 0;
function progress(on) {
  const bar = document.getElementById("progress");
  inflight = Math.max(0, inflight + (on ? 1 : -1));
  if (inflight > 0) {
    bar.classList.remove("is-done");
    bar.classList.add("is-busy");
  } else {
    bar.classList.remove("is-busy");
    bar.classList.add("is-done");
  }
}

async function api(path, options) {
  progress(true);
  try {
    const response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Request failed");
    return payload;
  } finally {
    progress(false);
  }
}

function setStatus(text) {
  const el = document.getElementById("status-text") || document.getElementById("status");
  el.textContent = text;
}

function toast(text, kind = "ok") {
  const root = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = `toast ${kind === "error" ? "error" : ""}`;
  el.setAttribute("role", kind === "error" ? "alert" : "status");
  el.innerHTML = `${kind === "error" ? icon("alert") : icon("check")}<span>${escapeHtml(text)}</span>`;
  root.appendChild(el);
  window.setTimeout(() => {
    el.classList.add("out");
    window.setTimeout(() => el.remove(), 220);
  }, 3400);
}

function report(text, kind = "ok") {
  setStatus(text);
  toast(text, kind);
}

async function busy(button, task) {
  if (!button) return task();
  const original = button.innerHTML;
  button.classList.add("is-busy");
  button.setAttribute("aria-busy", "true");
  button.innerHTML = `<span class="spin" aria-hidden="true"></span>${escapeHtml(button.textContent.trim())}`;
  try {
    return await task();
  } finally {
    button.classList.remove("is-busy");
    button.removeAttribute("aria-busy");
    button.innerHTML = original;
  }
}

async function load() {
  state.data = await api("/api/dashboard");
  state.error = null;
  render();
  const m = state.data.metrics;
  setStatus(`${m.reviewCount} reviews · ${state.data.llm} · demo outbox`);
}

/* ---------- Count-up ---------- */
function rollNumbers(root) {
  root.querySelectorAll("[data-roll]").forEach((el) => {
    const target = Number(el.dataset.roll);
    const decimals = Number(el.dataset.decimals || 0);
    const suffix = el.dataset.suffix || "";
    if (reduceMotion || !Number.isFinite(target)) {
      el.textContent = `${target.toFixed(decimals)}${suffix}`;
      return;
    }
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = `${(target * eased).toFixed(decimals)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* ---------- Overview ---------- */
function forkNumbers() {
  const d = state.data;
  const requested = d.jobs.filter((job) => job.last_request_step || job.status === "review_requested" || job.status === "reviewed").length;
  const publicCount = d.metrics.highRatings;
  const privateCount = d.metrics.privateFeedback;
  return { requested, publicCount, privateCount, rated: publicCount + privateCount };
}

function renderFork() {
  const f = forkNumbers();
  const m = state.data.metrics;
  const vertical = window.matchMedia("(max-width: 640px)").matches;
  const label = `${f.requested} review requests sent. ${f.publicCount} customers rated 4 to 5 stars and went to Google. ${f.privateCount} rated 1 to 3 stars and wrote to the owner privately.`;
  if (vertical) {
    const pIn = "M170 18V118";
    const pPub = "M170 118C170 168 70 160 70 214";
    const pPri = "M170 118C170 168 270 160 270 214";
    return `
      <svg viewBox="0 0 340 350" role="img" aria-label="${escapeHtml(label)}">
        <text class="lbl" x="190" y="34">Requests sent</text>
        <text class="big" x="188" y="88" data-roll="${f.requested}">${f.requested}</text>
        <path class="road road-in drawn" style="--len:100" d="${pIn}"/>
        <path class="road road-public drawn" style="--len:150" d="${pPub}"/>
        <path class="road road-private drawn" style="--len:150" d="${pPri}"/>
        <path class="flow" d="${pIn}"/><path class="flow" d="${pPub}"/><path class="flow flow-private" d="${pPri}"/>
        <circle class="split" cx="170" cy="118" r="11"/>
        <text class="lbl" x="190" y="122">${f.rated} rated</text>
        <text class="lbl tag-public" x="6" y="250">4–5★ → Google</text>
        <text class="big" x="4" y="304" data-roll="${f.publicCount}">${f.publicCount}</text>
        <text class="sub" x="6" y="332">${m.googleClickThrough}% opened Google</text>
        <text class="lbl tag-private" x="190" y="250">1–3★ → Owner</text>
        <text class="big" x="188" y="304" data-roll="${f.privateCount}">${f.privateCount}</text>
        <text class="sub" x="190" y="332">${m.recoveredCustomers} recovered</text>
      </svg>`;
  }
  const pIn = "M8 150H300";
  const pPub = "M300 150C400 150 420 62 540 62H600";
  const pPri = "M300 150C400 150 420 238 540 238H600";
  return `
    <svg viewBox="0 0 860 300" role="img" aria-label="${escapeHtml(label)}">
      <text class="lbl" x="8" y="62">Requests sent</text>
      <text class="big" x="6" y="118" data-roll="${f.requested}">${f.requested}</text>
      <path class="road road-in drawn" style="--len:300" d="${pIn}"/>
      <path class="road road-public drawn" style="--len:340" d="${pPub}"/>
      <path class="road road-private drawn" style="--len:340" d="${pPri}"/>
      <path class="flow" d="${pIn}"/><path class="flow" d="${pPub}"/><path class="flow flow-private" d="${pPri}"/>
      <circle class="split" cx="300" cy="150" r="13"/>
      <text class="lbl" x="300" y="196" text-anchor="middle">Rating · ${f.rated}</text>
      <text class="lbl tag-public" x="624" y="36">4–5★ → Google review</text>
      <text class="big" x="620" y="92" data-roll="${f.publicCount}">${f.publicCount}</text>
      <text class="sub" x="624" y="118">${m.googleClickThrough}% opened Google</text>
      <text class="lbl tag-private" x="624" y="212">1–3★ → Owner, privately</text>
      <text class="big" x="620" y="268" data-roll="${f.privateCount}">${f.privateCount}</text>
      <text class="sub" x="624" y="294">${m.recoveredCustomers} recovered by a call</text>
    </svg>`;
}

function renderMeter(avg) {
  return `<div class="meter" aria-hidden="true">${[1, 2, 3, 4, 5].map((n) => {
    const fill = Math.max(0, Math.min(1, avg - (n - 1)));
    return `<i><b style="--fill:0" data-fill="${fill}"></b></i>`;
  }).join("")}</div>`;
}

function renderTrend() {
  const points = state.data.trend;
  if (!points.length) {
    return emptyState("chart", "No trend yet", "Import or collect a few reviews and the rating line draws itself here.");
  }
  const narrow = window.matchMedia("(max-width: 640px)").matches;
  const width = narrow ? 360 : 620;
  const height = narrow ? 180 : 200;
  const padX = 28;
  const padY = 18;
  const coords = points.map((point, index) => {
    const x = padX + (index * (width - padX * 2)) / Math.max(points.length - 1, 1);
    const y = height - padY - ((point.average - 1) / 4) * (height - padY * 2);
    return [x, y, point];
  });
  const line = coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${coords.at(-1)[0].toFixed(1)},${height - padY} L${coords[0][0].toFixed(1)},${height - padY} Z`;
  let len = 0;
  for (let i = 1; i < coords.length; i += 1) len += Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]);
  const gridY = [1, 2, 3, 4, 5].map((v) => {
    const y = height - padY - ((v - 1) / 4) * (height - padY * 2);
    return `<line class="grid-line" x1="${padX}" x2="${width - padX}" y1="${y}" y2="${y}"/><text class="axis" x="0" y="${y + 3}">${v}.0</text>`;
  }).join("");
  const step = Math.max(1, Math.ceil(points.length / 7));
  return `
    <div class="chart" id="trend">
      <svg viewBox="0 0 ${width} ${height + 18}" role="img" aria-label="Average rating by month, from ${escapeHtml(monthLabel(points[0].month))} to ${escapeHtml(monthLabel(points.at(-1).month))}">
        <defs>
          <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color="#ffc53d" stop-opacity="0.22" />
            <stop offset="100%" stop-color="#ffc53d" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${gridY}
        <path class="area" d="${area}"></path>
        <path class="line draw" style="--len:${Math.ceil(len)}" d="${line}"></path>
        ${coords.map(([x, y, point], index) => `
          <circle class="hit" cx="${x}" cy="${y}" r="14" data-tip="${escapeHtml(monthLabel(point.month))} · ${escapeHtml(point.average)}★ · ${escapeHtml(plural(point.count, "review"))}"></circle>
          <circle class="pt" cx="${x}" cy="${y}" r="3.5"></circle>
          ${index % step === 0 || index === coords.length - 1 ? `<text class="axis" x="${x}" y="${height + 14}" text-anchor="middle">${escapeHtml(monthLabel(point.month))}</text>` : ""}
        `).join("")}
      </svg>
      <div class="tip" id="trend-tip"></div>
    </div>`;
}

function renderTopics() {
  const rows = state.data.topics;
  const total = rows.reduce((sum, row) => sum + row.positive + row.neutral + row.negative, 0);
  if (!total) return emptyState("chart", "Topics appear after analysis", "Run “Analyze new reviews” and Vouch sorts what customers talk about.");
  const max = Math.max(1, ...rows.map((row) => row.positive + row.neutral + row.negative));
  return `
    <div>
      ${rows.map((row, i) => {
        const sum = row.positive + row.neutral + row.negative;
        const w = (v) => (v / max) * 100;
        return `
          <div class="topic" title="${row.positive} positive · ${row.neutral} neutral · ${row.negative} negative">
            <span class="topic-name">${escapeHtml(row.topic)}</span>
            <div class="bar" style="width:${Math.max(6, w(sum))}%">
              ${row.positive ? `<span class="pos" style="flex:${row.positive};animation-delay:${i * 60}ms"></span>` : ""}
              ${row.neutral ? `<span class="neu" style="flex:${row.neutral};animation-delay:${i * 60}ms"></span>` : ""}
              ${row.negative ? `<span class="neg" style="flex:${row.negative};animation-delay:${i * 60}ms"></span>` : ""}
            </div>
            <span class="num muted" style="text-align:right">${sum}</span>
          </div>`;
      }).join("")}
      <div class="legend" style="margin-top:12px"><span><i style="background:var(--ok)"></i>Positive</span><span><i style="background:var(--faint)"></i>Neutral</span><span><i style="background:var(--danger)"></i>Negative</span></div>
    </div>`;
}

function reviewRow(review) {
  const tone = review.rating >= 4 ? "high" : "low";
  return `
    <button class="row-item review-open" data-id="${escapeHtml(review.id)}">
      <span class="avatar ${tone}">${escapeHtml(initials(review.author))}</span>
      <span style="min-width:0">
        <span class="row-title">${escapeHtml(review.author)} ${starRow(review.rating)}</span>
        <span class="row-text">${escapeHtml(review.body)}</span>
      </span>
      <span class="muted mono" style="font-size:11.5px">${escapeHtml(relDate(review.reviewed_at))}</span>
    </button>`;
}

function renderDashboard() {
  const d = state.data;
  const m = d.metrics;
  const pending = d.reviews.filter((review) => review.reply_status !== "approved").slice(0, 5);
  const attention = [
    ...d.alerts.map((alert) => ({ kind: "alert", id: alert.id, title: alert.title, body: alert.body })),
    ...d.tasks.map((task) => ({ kind: "task", id: task.id, title: task.title, body: task.reason })),
  ].slice(0, 5);
  const firstName = String(d.owner || "").split(" ")[0] || "there";
  return `
    <div class="view-head">
      <div>
        <p class="eyebrow">${escapeHtml(d.company)} · ${escapeHtml(d.city || "")}</p>
        <h1 class="display" style="margin-top:8px">Good to see you, ${escapeHtml(firstName)}.</h1>
        <p>${m.alertCount || m.callCount ? `${plural(m.alertCount, "alert")} and ${plural(m.callCount, "call")} need you today. Everything else is on autopilot.` : "Nothing needs you today. The agent is handling requests and replies."}</p>
      </div>
      <div class="actions"><button class="btn" data-goto="inbox">${icon("inbox")}Open private inbox</button></div>
    </div>

    <div class="stagger" style="display:grid;gap:16px">
      <section class="poster" aria-label="Reputation overview">
        <div class="poster-score">
          <p class="eyebrow">Average rating · Google</p>
          <p class="score" data-roll="${m.averageRating}" data-decimals="1">${m.averageRating.toFixed(1)}</p>
          <p class="score-of">out of 5 · ${plural(m.reviewCount, "review")}</p>
          ${renderMeter(m.averageRating)}
          <div class="foot">
            <div><span class="eyebrow">Last 30 days</span><span class="num">+${m.velocity30}</span></div>
            <div><span class="eyebrow">Unanalyzed</span><span class="num">${m.unanalyzed}</span></div>
          </div>
        </div>
        <div class="fork" id="fork">
          <div class="fork-head">
            <p class="eyebrow">The fork — every rating takes one road</p>
            <span class="chip outline"><span class="live-dot" aria-hidden="true"></span>Live</span>
          </div>
          ${renderFork()}
        </div>
      </section>

      <section class="kpis" aria-label="Key numbers">
        <div class="kpi"><span class="eyebrow">Reviews · 30d</span><span class="num" data-roll="${m.velocity30}">${m.velocity30}</span><p class="hint">new on Google</p></div>
        <div class="kpi"><span class="eyebrow">Request conversion</span><span class="num" data-roll="${m.conversion}" data-decimals="${Number.isInteger(m.conversion) ? 0 : 1}" data-suffix="%">${m.conversion}%</span><p class="hint">requests that became reviews</p></div>
        <div class="kpi"><span class="eyebrow">4–5★ to Google</span><span class="num" data-roll="${m.googleClickThrough}" data-suffix="%">${m.googleClickThrough}%</span><p class="hint">of happy customers opened it</p></div>
        <div class="kpi"><span class="eyebrow">Recovered</span><span class="num" data-roll="${m.recoveredCustomers}">${m.recoveredCustomers}</span><p class="hint">of ${plural(m.privateFeedback, "private note")}</p></div>
        <div class="kpi"><span class="eyebrow">Replies pending</span><span class="num" data-roll="${m.pendingReplies}">${m.pendingReplies}</span><p class="hint">drafted, waiting on you</p></div>
      </section>

      <div class="grid-main">
        <section class="panel">
          <div class="panel-head"><h2><span class="idx">A</span>Rating trend</h2><span class="muted mono" style="font-size:11.5px">monthly average</span></div>
          <div class="panel-body">${renderTrend()}</div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2><span class="idx">B</span>Needs you</h2><button class="btn btn-ghost btn-sm" data-goto="alerts">See all</button></div>
          <div class="list" style="margin-top:8px">
            ${attention.map((item) => `
              <div class="row-item">
                <span class="avatar ${item.kind === "alert" ? "low" : "high"}">${icon(item.kind === "alert" ? "alerts" : "phone", 'width="15" height="15"')}</span>
                <span style="min-width:0"><span class="row-title">${escapeHtml(item.title)}</span><span class="row-text">${escapeHtml(item.body)}</span></span>
                <button class="btn btn-sm ${item.kind === "alert" ? "alert-done" : "task-done"}" data-id="${escapeHtml(item.id)}" aria-label="Mark ${escapeHtml(item.title)} done">${icon("check")}</button>
              </div>`).join("") || `<div>${emptyState("calm", "All clear", "No alerts and no calls. The agent will flag anything that needs a human.")}</div>`}
          </div>
        </section>
      </div>

      <div class="grid-main">
        <section class="panel">
          <div class="panel-head"><h2><span class="idx">C</span>Replies waiting on you</h2><button class="btn btn-ghost btn-sm" data-goto="reviews">All reviews</button></div>
          <div class="list" style="margin-top:8px">
            ${pending.map(reviewRow).join("") || `<div>${emptyState("calm", "Inbox zero on replies", "Every Google review has an approved reply.")}</div>`}
          </div>
        </section>
        <section class="panel">
          <div class="panel-head"><h2><span class="idx">D</span>What customers talk about</h2></div>
          <div class="panel-body">${renderTopics()}</div>
        </section>
      </div>
    </div>`;
}

/* ---------- Empty states ---------- */
const ILLUSTRATIONS = {
  inbox: '<rect class="ill-fill" x="14" y="16" width="86" height="58"/><path class="ill-line" d="m16 18 41 30 41-30"/><path class="ill-sky" d="M66 84 92 58"/><circle class="ill-dot" cx="66" cy="84" r="4"/>',
  chart: '<path class="ill-line" d="M8 82h116"/><path class="ill-ink" d="M10 70c18 0 20-28 38-28s20 16 34 16 22-34 40-34"/><circle class="ill-dot" cx="122" cy="24" r="5"/>',
  calm: '<path class="ill-gold" d="M66 78 42 22"/><path class="ill-sky" d="m66 78 24-56"/><circle class="ill-dot" cx="66" cy="78" r="6"/><path class="ill-line" d="M14 88h104"/>',
  outbox: '<path class="ill-ink" d="M14 46h60"/><path class="ill-gold" d="M74 46c18 0 22-24 44-24"/><path class="ill-sky" d="M74 46c18 0 22 24 44 24"/><circle class="ill-dot" cx="74" cy="46" r="6"/>',
  reviews: '<path class="ill-fill" d="m66 10 14 28 30 4-22 21 5 30-27-14-27 14 5-30-22-21 30-4z"/><path class="ill-gold" d="M30 88h72"/>',
};

function emptyState(kind, title, body, action = "") {
  return `<div class="empty"><svg viewBox="0 0 120 90" aria-hidden="true">${ILLUSTRATIONS[kind] || ILLUSTRATIONS.calm}</svg><h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p>${action}</div>`;
}

/* ---------- Inbox ---------- */
function stepper(status) {
  const order = ["new", "contacted", "resolved"];
  const idx = Math.max(0, order.indexOf(status));
  const label = { new: "New", contacted: "Contacted", resolved: "Recovered" };
  return `<div class="steps" aria-label="Status: ${escapeHtml(label[order[idx]])}">${order.map((s, i) => `<span class="step ${i < idx ? "done" : i === idx ? "current" : ""}"><i></i>${label[s]}</span>`).join("")}</div>`;
}

function renderInbox() {
  const items = state.data.feedback || [];
  const head = `
    <div class="view-head">
      <div>
        <p class="eyebrow">The private road · 1–3★</p>
        <h1 class="display" style="margin-top:8px">Private inbox</h1>
        <p>Notes from unhappy customers, word for word. Nothing here is ever posted. Call, fix it, then mark them recovered.</p>
      </div>
      <div class="actions"><span class="chip sky">${icon("lock")} Owner only</span></div>
    </div>`;
  if (!items.length) {
    return `${head}<div class="panel">${emptyState("inbox", "No private notes yet", "When a customer taps 1 to 3 stars, their note lands here first — before it ever becomes a public review.")}</div>`;
  }
  return `
    ${head}
    <div class="notes stagger">
      ${items.map((item) => `
        <article class="note is-${escapeHtml(item.status)}">
          <div class="note-side">
            <div style="display:flex;gap:12px;align-items:center;min-width:0">
              <span class="avatar low">${escapeHtml(initials(item.customer_name))}</span>
              <div style="min-width:0">
                <p style="font-weight:600">${escapeHtml(item.customer_name)}</p>
                ${starRow(Number(item.rating))}
              </div>
            </div>
            <p class="muted" style="font-size:13px">${escapeHtml(item.job)}${item.customer_phone ? `<br><a class="link mono" href="tel:${escapeHtml(item.customer_phone)}">${escapeHtml(item.customer_phone)}</a>` : ""}</p>
            ${stepper(item.status)}
          </div>
          <div style="min-width:0">
            <p class="note-quote">“${escapeHtml(item.comment || "")}”</p>
            ${item.summary || item.recovery_action ? `
              <div class="agent-read">
                <span class="eyebrow">Agent read</span>
                ${item.summary ? `<p>${escapeHtml(item.summary)}</p>` : ""}
                ${item.recovery_action ? `<p class="next">→ ${escapeHtml(item.recovery_action)}</p>` : ""}
              </div>` : ""}
            <label class="field" style="margin-top:16px">Owner notes
              <textarea class="textarea inbox-notes" rows="2" data-id="${escapeHtml(item.id)}" placeholder="What did you agree on?">${escapeHtml(item.notes || "")}</textarea>
            </label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
              ${item.customer_phone ? `<a class="btn" href="tel:${escapeHtml(item.customer_phone)}">${icon("phone")}Call ${escapeHtml(String(item.customer_name).split(" ")[0])}</a>` : ""}
              <button class="btn inbox-status" data-id="${escapeHtml(item.id)}" data-status="contacted" ${item.status === "contacted" || item.status === "resolved" ? "disabled" : ""}>Mark contacted</button>
              <button class="btn btn-primary inbox-status" data-id="${escapeHtml(item.id)}" data-status="resolved" ${item.status === "resolved" ? "disabled" : ""}>${icon("check")}${item.status === "resolved" ? "Recovered" : "Mark recovered"}</button>
            </div>
          </div>
        </article>`).join("")}
    </div>`;
}

/* ---------- Jobs ---------- */
const JOB_STATUS = {
  scheduled: ["muted", "Scheduled"],
  in_progress: ["sky", "In progress"],
  completed: ["ok", "Completed"],
  review_requested: ["gold", "Request sent"],
  reviewed: ["ok", "Reviewed"],
};

function renderJobs() {
  const jobs = state.data.jobs;
  return `
    <div class="view-head">
      <div>
        <p class="eyebrow">Where every request starts</p>
        <h1 class="display" style="margin-top:8px">Jobs</h1>
        <p>Mark a job complete and Vouch writes the review request — email plus text — pointing to the customer's private rating page.</p>
      </div>
    </div>
    <div class="stagger" style="display:grid;gap:16px">
      <section class="panel">
        <div class="panel-head"><h2>Add a job</h2><span class="muted" style="font-size:12.5px">All fields required</span></div>
        <form id="job-form" class="panel-body form-grid" novalidate>
          <label class="field">Customer name<input name="customer" class="input" autocomplete="name" placeholder="Jordan Reyes" required /></label>
          <label class="field">Job<input name="job" class="input" placeholder="Kitchen backsplash" required /></label>
          <label class="field">Email<input name="email" type="email" class="input" autocomplete="email" placeholder="jordan@example.com" required /></label>
          <label class="field">Phone<input name="phone" type="tel" class="input" autocomplete="tel" placeholder="206-555-0199" required /></label>
          <div style="grid-column:1/-1;display:flex;justify-content:flex-start"><button class="btn btn-primary" type="submit">${icon("plus")}Save job</button></div>
        </form>
      </section>
      <section class="panel table-wrap">
        ${jobs.length ? `
        <table class="table">
          <thead><tr><th>Customer</th><th>Job</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>
            ${jobs.map((job) => {
              const [tone, label] = JOB_STATUS[job.status] || ["muted", String(job.status).replaceAll("_", " ")];
              const canComplete = job.status === "scheduled" || job.status === "in_progress";
              return `
                <tr>
                  <td><span style="display:flex;align-items:center;gap:10px"><span class="avatar">${escapeHtml(initials(job.customer_name))}</span><span style="font-weight:600">${escapeHtml(job.customer_name)}</span></span></td>
                  <td class="text-2">${escapeHtml(job.job)}</td>
                  <td><span class="chip ${tone}">${escapeHtml(label)}</span></td>
                  <td class="cell-actions" style="text-align:right;white-space:nowrap">
                    ${canComplete ? `<button class="btn btn-sm complete-job" data-id="${escapeHtml(job.id)}">${icon("check")}Mark complete</button>` : ""}
                    <a class="btn btn-ghost btn-sm" href="${escapeHtml(safeHttpUrl(job.feedbackUrl))}" target="_blank" rel="noopener">Feedback page${icon("external")}</a>
                  </td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>` : emptyState("calm", "No jobs yet", "Add your first job above. When it's done, Vouch asks the customer how it went.")}
      </section>
    </div>`;
}

/* ---------- Reviews ---------- */
const SENTIMENT_TONE = { positive: "ok", neutral: "muted", negative: "danger" };

function renderReviews() {
  const all = state.data.reviews;
  const head = `
    <div class="view-head">
      <div>
        <p class="eyebrow">The public road · Google</p>
        <h1 class="display" style="margin-top:8px">Reviews</h1>
        <p>Every Google review, read by the agent, with a reply drafted in your voice. Nothing is posted until you approve it.</p>
      </div>
      <div class="seg" role="tablist" aria-label="Filter reviews">
        ${[["all", "All"], ["pending", "Needs reply"], ["approved", "Approved"]].map(([key, label]) => `<button role="tab" aria-selected="${state.reviewFilter === key}" class="seg-btn ${state.reviewFilter === key ? "is-active" : ""}" data-filter="${key}">${label}</button>`).join("")}
      </div>
    </div>`;
  if (!all.length) return `${head}<div class="panel">${emptyState("reviews", "No reviews imported yet", "Paste a Google review or import a CSV and the agent will read it and draft a reply.", `<button class="btn btn-primary" data-goto="import">${icon("import")}Import reviews</button>`)}</div>`;
  const list = all.filter((review) => state.reviewFilter === "all"
    || (state.reviewFilter === "pending" ? review.reply_status !== "approved" : review.reply_status === "approved"));
  return `
    ${head}
    <div class="panel">
      ${list.length ? `<div class="list stagger">
        ${list.map((review) => {
          const reply = review.reply_final || review.reply_draft;
          const replyChip = review.reply_status === "approved" ? `<span class="chip ok">Reply approved</span>` : review.reply_status === "draft" ? `<span class="chip gold">Draft ready</span>` : `<span class="chip muted">No draft</span>`;
          return `
            <button class="row-item review-open" data-id="${escapeHtml(review.id)}">
              <span class="avatar ${review.rating >= 4 ? "high" : "low"}">${escapeHtml(initials(review.author))}</span>
              <span style="min-width:0;display:grid;gap:6px">
                <span class="row-title">${escapeHtml(review.author)} ${starRow(review.rating)}</span>
                <span class="text-2">${escapeHtml(review.body)}</span>
                <span style="display:flex;flex-wrap:wrap;gap:6px">
                  ${review.sentiment ? `<span class="chip ${SENTIMENT_TONE[review.sentiment] || "muted"}">${escapeHtml(review.sentiment)}</span>` : `<span class="chip muted">Not analyzed</span>`}
                  ${(review.topics || []).map((topic) => `<span class="chip outline">${escapeHtml(topic)}</span>`).join("")}
                  ${replyChip}
                </span>
                ${reply ? `<span class="muted" style="font-size:13px;border-left:3px solid var(--gold);padding-left:10px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHtml(reply)}</span>` : ""}
              </span>
              <span class="muted mono" style="font-size:11.5px">${escapeHtml(relDate(review.reviewed_at))}</span>
            </button>`;
        }).join("")}
      </div>` : emptyState("calm", "Nothing in this filter", "Switch filters to see the rest of your reviews.")}
    </div>`;
}

/* ---------- Alerts ---------- */
function renderAlerts() {
  const d = state.data;
  return `
    <div class="view-head">
      <div>
        <p class="eyebrow">Human in the loop</p>
        <h1 class="display" style="margin-top:8px">Alerts &amp; calls</h1>
        <p>Low ratings and unhappy notes become a call list. One call usually turns a one-star into a returning customer.</p>
      </div>
    </div>
    <div class="grid-2 stagger">
      <section class="panel">
        <div class="panel-head"><h2>Urgent alerts</h2><span class="chip danger">${d.alerts.length} open</span></div>
        <div class="list" style="margin-top:8px">
          ${d.alerts.map((alert) => `
            <div class="row-item">
              <span class="avatar low">${icon("alerts", 'width="15" height="15"')}</span>
              <span style="min-width:0"><span class="row-title">${escapeHtml(alert.title)}</span><span class="text-2" style="display:block;white-space:pre-wrap;margin-top:4px;font-size:13.5px">${escapeHtml(alert.body)}</span></span>
              <button class="btn btn-sm alert-done" data-id="${escapeHtml(alert.id)}">${icon("check")}Handled</button>
            </div>`).join("") || `<div>${emptyState("calm", "No open alerts", "You'll see one here the moment a customer rates 1–3 stars.")}</div>`}
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Call list</h2><span class="chip gold">${d.tasks.length} to call</span></div>
        <div class="list" style="margin-top:8px">
          ${d.tasks.map((task) => `
            <div class="row-item">
              <span class="avatar high">${icon("phone", 'width="15" height="15"')}</span>
              <span style="min-width:0"><span class="row-title">${escapeHtml(task.title)}</span><span class="text-2" style="display:block;margin-top:4px;font-size:13.5px">${escapeHtml(task.reason)}</span></span>
              <button class="btn btn-sm task-done" data-id="${escapeHtml(task.id)}">${icon("check")}Called</button>
            </div>`).join("") || `<div>${emptyState("calm", "Nobody to call", "Calls are added when a customer needs a personal follow-up.")}</div>`}
        </div>
      </section>
    </div>`;
}

/* ---------- Outbox ---------- */
function mailBody(message) {
  return `
    <div class="head">
      <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="chip ${message.channel === "sms" ? "sky" : "gold"}">${escapeHtml(message.channel)}</span><span class="chip outline">${escapeHtml(message.provider)}</span></div>
      <h2 class="display" style="font-size:22px">${escapeHtml(message.subject || "Text message")}</h2>
      <p class="muted">To <span class="mono">${escapeHtml(message.to_addr)}</span>${message.created_at ? ` · ${escapeHtml(relDate(message.created_at))}` : ""}</p>
    </div>
    <pre>${escapeHtml(message.body)}</pre>`;
}

function renderOutbox() {
  const box = state.data.outbox;
  const head = `
    <div class="view-head">
      <div>
        <p class="eyebrow">Demo outbox · nothing leaves this machine</p>
        <h1 class="display" style="margin-top:8px">Outbox</h1>
        <p>Every request the agent wrote. Links point to the private rating page — never straight to Google.</p>
      </div>
      <div class="actions"><button class="btn btn-primary" data-action="run">${icon("send")}Run today's requests</button></div>
    </div>`;
  if (!box.length) return `${head}<div class="panel">${emptyState("outbox", "No messages yet", "Run today's requests and the agent writes an email and a text for each finished job.", `<button class="btn btn-primary" data-action="run">${icon("send")}Run today's requests</button>`)}</div>`;
  if (!box.some((m) => String(m.id) === String(state.mailId))) state.mailId = box[0].id;
  const active = box.find((m) => String(m.id) === String(state.mailId));
  return `
    ${head}
    <section class="mail">
      <div class="mail-list" role="listbox" aria-label="Messages">
        ${box.map((message) => `
          <button class="mail-item ${String(message.id) === String(state.mailId) ? "is-active" : ""}" data-mail="${escapeHtml(message.id)}" role="option" aria-selected="${String(message.id) === String(state.mailId)}">
            <span style="display:flex;justify-content:space-between;gap:8px"><span class="eyebrow">${escapeHtml(message.channel)}</span><span class="muted mono" style="font-size:11px">${escapeHtml(relDate(message.created_at))}</span></span>
            <span class="subj">${escapeHtml(message.subject || "Text message")}</span>
            <span class="to">${escapeHtml(message.to_addr)}</span>
          </button>`).join("")}
      </div>
      <article class="mail-view" aria-live="polite">${mailBody(active)}</article>
    </section>`;
}

/* ---------- Import ---------- */
function renderImport() {
  return `
    <div class="view-head">
      <div>
        <p class="eyebrow">Bring in Google reviews</p>
        <h1 class="display" style="margin-top:8px">Import reviews</h1>
        <p>Paste one review or a CSV. Then run “Analyze new reviews” to get sentiment, topics and a reply draft.</p>
      </div>
    </div>
    <div class="grid-2 stagger">
      <form id="review-form" class="panel" novalidate>
        <div class="panel-head"><h2>Paste a review</h2></div>
        <div class="panel-body" style="display:grid;gap:14px">
          <label class="field">Reviewer name<input name="author" class="input" placeholder="Priya Shah" required /></label>
          <fieldset class="field"><legend style="margin-bottom:6px">Rating</legend>
            <div class="rating-pick">
              ${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}" ${n === 5 ? "checked" : ""} required /><span>${n}★</span></label>`).join("")}
            </div>
          </fieldset>
          <label class="field">Review text<textarea name="body" class="textarea" rows="5" placeholder="What the customer wrote on Google" required></textarea></label>
          <div><button class="btn btn-primary" type="submit">${icon("plus")}Save review</button></div>
        </div>
      </form>
      <form id="csv-form" class="panel" novalidate>
        <div class="panel-head"><h2>Import CSV</h2><span class="mono muted" style="font-size:11.5px">author,rating,body</span></div>
        <div class="panel-body" style="display:grid;gap:14px">
          <label class="field">CSV rows<textarea name="csv" class="textarea mono" rows="9" style="font-size:12.5px" placeholder="author,rating,body&#10;Dana Wu,5,Tile work is flawless and they finished early."></textarea></label>
          <div><button class="btn btn-primary" type="submit">${icon("import")}Import reviews</button></div>
        </div>
      </form>
    </div>`;
}

/* ---------- Render ---------- */
function updateChrome() {
  const d = state.data;
  document.getElementById("view-title").textContent = titles[state.view];
  document.title = `${titles[state.view]} · Vouch`;
  document.querySelectorAll("[data-view]").forEach((button) => {
    const on = button.dataset.view === state.view;
    button.classList.toggle("is-active", on);
    if (on) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  moveIndicator();
  if (!d) return;
  const company = d.company || "Harbor & Pine";
  document.getElementById("ws-name").textContent = company.replace(/ Remodeling$/, "");
  document.getElementById("ws-city").textContent = d.city || "Reputation desk";
  const openFeedback = (d.feedback || []).filter((item) => item.status !== "resolved").length;
  const counts = { inbox: openFeedback, reviews: d.metrics.pendingReplies, alerts: d.metrics.alertCount + d.metrics.callCount };
  document.querySelectorAll("[data-count]").forEach((el) => {
    const value = counts[el.dataset.count] || 0;
    el.textContent = value ? String(value) : "";
    el.style.display = value ? "" : "none";
  });
  const badge = document.querySelector('[data-badge="inbox"]');
  if (badge) badge.hidden = !openFeedback;
}

function moveIndicator() {
  const indicator = document.getElementById("nav-indicator");
  const active = document.querySelector(".index .nav-btn.is-active");
  if (!indicator || !active) return;
  indicator.style.width = `${active.offsetWidth}px`;
  indicator.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
}

function render(animate = true) {
  updateChrome();
  const view = document.getElementById("view");
  const renderers = {
    dashboard: renderDashboard,
    inbox: renderInbox,
    jobs: renderJobs,
    reviews: renderReviews,
    alerts: renderAlerts,
    outbox: renderOutbox,
    import: renderImport,
  };
  view.innerHTML = renderers[state.view]();
  if (animate) {
    view.classList.remove("view-enter");
    void view.offsetWidth;
    view.classList.add("view-enter");
  }
  rollNumbers(view);
  view.querySelectorAll(".panel, .poster, .kpi, .note").forEach((card) => card.classList.add("spot"));
  requestAnimationFrame(() => {
    view.querySelectorAll("[data-fill]").forEach((el) => { el.style.setProperty("--fill", el.dataset.fill); });
  });
  const fork = document.getElementById("fork");
  if (fork) window.setTimeout(() => fork.classList.add("ready"), reduceMotion ? 0 : 1500);
  bindView();
}

function go(viewName) {
  if (!titles[viewName]) return;
  state.view = viewName;
  if (state.data) render();
  else updateChrome();
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
}

/* ---------- Drawer ---------- */
let lastFocus = null;

function openDrawer(html) {
  const drawer = document.getElementById("drawer");
  lastFocus = document.activeElement;
  drawer.innerHTML = html;
  drawer.classList.add("open");
  document.getElementById("scrim").classList.add("open");
  drawer.querySelector("[data-close]")?.addEventListener("click", closeDrawer);
  window.setTimeout(() => drawer.querySelector("textarea, [data-close]")?.focus(), 60);
}

function closeDrawer() {
  document.getElementById("drawer").classList.remove("open");
  document.getElementById("scrim").classList.remove("open");
  lastFocus?.focus?.();
}

function openReview(id) {
  const review = state.data.reviews.find((item) => item.id === id);
  if (!review) return;
  const reply = review.reply_final || review.reply_draft || "";
  openDrawer(`
    <div class="drawer-head">
      <span class="avatar ${review.rating >= 4 ? "high" : "low"}">${escapeHtml(initials(review.author))}</span>
      <div style="min-width:0"><p id="drawer-title" style="font-weight:600">${escapeHtml(review.author)}</p><p class="muted mono" style="font-size:11.5px">${escapeHtml(relDate(review.reviewed_at))} · Google</p></div>
      <button class="btn btn-ghost btn-icon" data-close aria-label="Close" style="margin-left:auto">${icon("close")}</button>
    </div>
    <div class="drawer-body">
      ${starRow(review.rating, 16)}
      <p class="quote" style="margin-top:12px">“${escapeHtml(review.body)}”</p>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:14px">
        ${review.sentiment ? `<span class="chip ${SENTIMENT_TONE[review.sentiment] || "muted"}">${escapeHtml(review.sentiment)}</span>` : `<span class="chip muted">Not analyzed</span>`}
        ${(review.topics || []).map((topic) => `<span class="chip outline">${escapeHtml(topic)}</span>`).join("")}
      </div>
      <div class="agent-read">
        <span class="eyebrow">Agent read</span>
        <p>${escapeHtml(review.summary || "Not analyzed yet. Run “Analyze new reviews” to get a summary and a reply draft.")}</p>
      </div>
      <label class="field" style="margin-top:20px">Public reply
        <textarea id="reply-text" class="textarea" rows="8" maxlength="1200">${escapeHtml(reply)}</textarea>
      </label>
      <p class="muted mono" style="font-size:11.5px;text-align:right;margin-top:6px"><span id="reply-count">${reply.length}</span> / 1200</p>
    </div>
    <div class="drawer-foot">
      <button class="btn btn-ghost" data-close>Cancel</button>
      <button id="approve-reply" class="btn btn-primary" data-id="${escapeHtml(review.id)}">${icon("check")}Approve reply</button>
    </div>`);
  const drawer = document.getElementById("drawer");
  drawer.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeDrawer));
  const area = document.getElementById("reply-text");
  area.addEventListener("input", () => { document.getElementById("reply-count").textContent = String(area.value.length); });
  const approve = document.getElementById("approve-reply");
  approve.onclick = () => busy(approve, async () => {
    try {
      await api(`/api/reviews/${review.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply: document.getElementById("reply-text").value }),
      });
      closeDrawer();
      await load();
      report("Reply approved.");
    } catch (error) {
      report(error.message, "error");
    }
  });
}

function openMailSheet(message) {
  openDrawer(`
    <div class="drawer-head"><p id="drawer-title" style="font-weight:600">Message</p><button class="btn btn-ghost btn-icon" data-close aria-label="Close" style="margin-left:auto">${icon("close")}</button></div>
    <div class="drawer-body mail-view" style="display:block;padding:22px">${mailBody(message)}</div>`);
}

/* ---------- Bindings ---------- */
function bindView() {
  const view = document.getElementById("view");
  view.querySelectorAll(".review-open").forEach((button) => {
    button.onclick = () => openReview(button.dataset.id);
  });
  view.querySelectorAll("[data-goto]").forEach((button) => {
    button.onclick = () => go(button.dataset.goto);
  });
  view.querySelectorAll('[data-action="run"]').forEach((button) => {
    button.onclick = () => runRequests(button);
  });
  view.querySelectorAll("[data-filter]").forEach((button) => {
    button.onclick = () => {
      state.reviewFilter = button.dataset.filter;
      render(false);
    };
  });
  view.querySelectorAll("[data-mail]").forEach((button) => {
    button.onclick = () => {
      state.mailId = button.dataset.mail;
      const message = state.data.outbox.find((m) => String(m.id) === String(state.mailId));
      if (window.matchMedia("(max-width: 860px)").matches && message) {
        openMailSheet(message);
        return;
      }
      render(false);
    };
  });
  const trend = document.getElementById("trend");
  if (trend) {
    const tip = document.getElementById("trend-tip");
    trend.querySelectorAll(".hit").forEach((hit) => {
      hit.addEventListener("mouseenter", () => {
        const box = trend.getBoundingClientRect();
        const r = hit.getBoundingClientRect();
        tip.textContent = hit.dataset.tip;
        tip.style.left = `${r.left - box.left + r.width / 2}px`;
        tip.style.top = `${r.top - box.top + r.height / 2}px`;
        tip.classList.add("show");
      });
      hit.addEventListener("mouseleave", () => tip.classList.remove("show"));
    });
  }
  view.querySelectorAll(".complete-job").forEach((button) => {
    button.onclick = () => busy(button, async () => {
      try {
        setStatus("Writing the review request…");
        const result = await api(`/api/jobs/${button.dataset.id}/complete`, { method: "POST" });
        await load();
        report(result.request ? `Request written by ${result.request.source}.` : "Job marked complete.");
      } catch (error) {
        report(error.message, "error");
      }
    });
  });
  view.querySelectorAll(".task-done").forEach((button) => {
    button.onclick = () => busy(button, async () => {
      try {
        await api(`/api/tasks/${button.dataset.id}/done`, { method: "POST" });
        await load();
        toast("Marked as called.");
      } catch (error) {
        report(error.message, "error");
      }
    });
  });
  view.querySelectorAll(".alert-done").forEach((button) => {
    button.onclick = () => busy(button, async () => {
      try {
        await api(`/api/alerts/${button.dataset.id}/done`, { method: "POST" });
        await load();
        toast("Alert handled.");
      } catch (error) {
        report(error.message, "error");
      }
    });
  });
  view.querySelectorAll(".inbox-status").forEach((button) => {
    button.onclick = () => busy(button, async () => {
      const notes = view.querySelector(`.inbox-notes[data-id="${button.dataset.id}"]`)?.value || "";
      try {
        await api(`/api/inbox/${button.dataset.id}`, {
          method: "POST",
          body: JSON.stringify({ status: button.dataset.status, notes }),
        });
        state.view = "inbox";
        await load();
        report(button.dataset.status === "resolved" ? "Customer marked recovered." : "Marked contacted.");
      } catch (error) {
        report(error.message, "error");
      }
    });
  });
  const jobForm = document.getElementById("job-form");
  if (jobForm) {
    jobForm.onsubmit = async (event) => {
      event.preventDefault();
      if (!jobForm.checkValidity()) {
        jobForm.reportValidity();
        return;
      }
      const form = new FormData(jobForm);
      await busy(jobForm.querySelector("[type=submit]"), async () => {
        try {
          await api("/api/jobs", {
            method: "POST",
            body: JSON.stringify(Object.fromEntries(form.entries())),
          });
          await load();
          toast("Job saved.");
        } catch (error) {
          report(error.message, "error");
        }
      });
    };
  }
  const reviewForm = document.getElementById("review-form");
  if (reviewForm) {
    reviewForm.onsubmit = async (event) => {
      event.preventDefault();
      if (!reviewForm.checkValidity()) {
        reviewForm.reportValidity();
        return;
      }
      const form = new FormData(reviewForm);
      await busy(reviewForm.querySelector("[type=submit]"), async () => {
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
          report("Review saved. Analyze new reviews to draft a reply.");
        } catch (error) {
          report(error.message, "error");
        }
      });
    };
  }
  const csvForm = document.getElementById("csv-form");
  if (csvForm) {
    csvForm.onsubmit = async (event) => {
      event.preventDefault();
      const form = new FormData(csvForm);
      await busy(csvForm.querySelector("[type=submit]"), async () => {
        try {
          const result = await api("/api/reviews/import", {
            method: "POST",
            body: JSON.stringify({ csv: form.get("csv") }),
          });
          await load();
          report(`Imported ${result.imported} reviews.`);
        } catch (error) {
          report(error.message, "error");
        }
      });
    };
  }
}

/* ---------- Agent actions ---------- */
async function runRequests(button) {
  await busy(button instanceof HTMLElement ? button : null, async () => {
    try {
      setStatus("Writing today's review requests…");
      const result = await api("/api/jobs/requests", { method: "POST" });
      state.view = "outbox";
      state.mailId = null;
      await load();
      const sources = [...new Set(result.generated.map((item) => item.source))].join(", ") || "none";
      report(`Wrote ${result.count} requests · ${sources}`);
    } catch (error) {
      report(error.message, "error");
    }
  });
}

async function analyzeNew(button) {
  await busy(button instanceof HTMLElement ? button : null, async () => {
    try {
      setStatus("Analyzing new reviews with Llama…");
      const result = await api("/api/reviews/analyze", { method: "POST" });
      state.view = "reviews";
      await load();
      const sources = [...new Set(result.analyzed.map((item) => item.source))].join(", ") || "none";
      report(`Analyzed ${result.count} reviews · ${sources}`);
    } catch (error) {
      report(error.message, "error");
    }
  });
}

async function resetDemo(button) {
  await busy(button instanceof HTMLElement ? button : null, async () => {
    try {
      await api("/api/demo/reset", { method: "POST" });
      await load();
      report("Sample shop restored.");
    } catch (error) {
      report(error.message, "error");
    }
  });
}

function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "light" ? "dark" : "light";
  root.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#fafaf9" : "#09090b");
  try { localStorage.setItem("vouch-theme", next); } catch {}
}

/* ---------- Command palette ---------- */
const COMMANDS = [
  ...VIEW_ORDER.map((view, i) => ({ group: "Go to", label: titles[view], icon: { dashboard: "overview" }[view] || view, key: String(i + 1), run: () => go(view) })),
  { group: "Agent", label: "Run today's requests", icon: "send", run: () => runRequests(document.getElementById("run-requests")) },
  { group: "Agent", label: "Analyze new reviews", icon: "spark", run: () => analyzeNew(document.getElementById("analyze-reviews")) },
  { group: "Agent", label: "Reset sample data", icon: "reset", run: () => resetDemo(document.getElementById("reset-demo")) },
  { group: "Preferences", label: "Switch light / dark", icon: "theme", run: toggleTheme },
];
let cmdIndex = 0;
let cmdFiltered = COMMANDS;

function renderCommands() {
  const list = document.getElementById("cmdk-list");
  let lastGroup = "";
  list.innerHTML = cmdFiltered.map((cmd, i) => {
    const group = cmd.group !== lastGroup ? `<li class="group eyebrow" role="presentation">${escapeHtml(cmd.group)}</li>` : "";
    lastGroup = cmd.group;
    return `${group}<li role="presentation"><button role="option" aria-selected="${i === cmdIndex}" class="${i === cmdIndex ? "is-active" : ""}" data-cmd="${i}">${icon(cmd.icon)}${escapeHtml(cmd.label)}${cmd.key ? `<span class="kbd">${cmd.key}</span>` : ""}</button></li>`;
  }).join("") || `<li class="group muted">No matches</li>`;
  list.querySelectorAll("[data-cmd]").forEach((button) => {
    button.onclick = () => runCommand(Number(button.dataset.cmd));
    button.onmousemove = () => {
      if (cmdIndex !== Number(button.dataset.cmd)) {
        cmdIndex = Number(button.dataset.cmd);
        renderCommands();
      }
    };
  });
}

function openCmdk() {
  const wrap = document.getElementById("cmdk");
  lastFocus = document.activeElement;
  wrap.classList.add("open");
  const input = document.getElementById("cmdk-input");
  input.value = "";
  cmdFiltered = COMMANDS;
  cmdIndex = 0;
  renderCommands();
  window.setTimeout(() => input.focus(), 20);
}

function closeCmdk() {
  document.getElementById("cmdk").classList.remove("open");
  lastFocus?.focus?.();
}

function runCommand(index) {
  const cmd = cmdFiltered[index];
  if (!cmd) return;
  closeCmdk();
  cmd.run();
}

document.getElementById("cmdk-input").addEventListener("input", (event) => {
  const q = event.target.value.trim().toLowerCase();
  cmdFiltered = COMMANDS.filter((cmd) => cmd.label.toLowerCase().includes(q) || cmd.group.toLowerCase().includes(q));
  cmdIndex = 0;
  renderCommands();
});

document.getElementById("cmdk").addEventListener("click", (event) => {
  if (event.target.id === "cmdk") closeCmdk();
});

document.addEventListener("keydown", (event) => {
  const cmdOpen = document.getElementById("cmdk").classList.contains("open");
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (cmdOpen) closeCmdk();
    else openCmdk();
    return;
  }
  if (cmdOpen) {
    if (event.key === "Escape") closeCmdk();
    if (event.key === "ArrowDown") { event.preventDefault(); cmdIndex = Math.min(cmdFiltered.length - 1, cmdIndex + 1); renderCommands(); }
    if (event.key === "ArrowUp") { event.preventDefault(); cmdIndex = Math.max(0, cmdIndex - 1); renderCommands(); }
    if (event.key === "Enter") { event.preventDefault(); runCommand(cmdIndex); }
    return;
  }
  if (event.key === "Escape" && document.getElementById("drawer").classList.contains("open")) {
    closeDrawer();
    return;
  }
  const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable;
  if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
  const n = Number(event.key);
  if (n >= 1 && n <= VIEW_ORDER.length) go(VIEW_ORDER[n - 1]);
});

/* ---------- Boot ---------- */
hydrateIcons();

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => go(button.dataset.view));
});
document.querySelectorAll("[data-cmdk]").forEach((button) => button.addEventListener("click", openCmdk));
document.getElementById("scrim").addEventListener("click", closeDrawer);
document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
document.getElementById("run-requests")?.addEventListener("click", (event) => runRequests(event.currentTarget));
document.getElementById("run-requests-mobile")?.addEventListener("click", (event) => runRequests(event.currentTarget));
document.getElementById("analyze-reviews")?.addEventListener("click", (event) => analyzeNew(event.currentTarget));
document.getElementById("reset-demo")?.addEventListener("click", (event) => resetDemo(event.currentTarget));

let resizeTimer = 0;
let lastVertical = window.matchMedia("(max-width: 640px)").matches;
window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    moveIndicator();
    const vertical = window.matchMedia("(max-width: 640px)").matches;
    if (vertical !== lastVertical && state.data && state.view === "dashboard") render(false);
    lastVertical = vertical;
  }, 120);
});

updateChrome();

load().catch((error) => {
  state.error = error.message;
  setStatus(error.message);
  document.getElementById("view").innerHTML = `
    <div class="error-card" role="alert">
      <p class="eyebrow" style="color:var(--danger)">Couldn't load the desk</p>
      <p>${escapeHtml(error.message)}</p>
      <button class="btn" id="retry">${icon("reset")}Try again</button>
    </div>`;
  document.getElementById("retry").onclick = () => window.location.reload();
});

/* ---------- Pointer spotlight on cards (presentation only) ---------- */
if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
  let spotFrame = 0;
  document.getElementById("view").addEventListener("pointermove", (event) => {
    const card = event.target.closest(".spot");
    if (!card || spotFrame) return;
    spotFrame = requestAnimationFrame(() => {
      spotFrame = 0;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      card.style.setProperty("--my", `${event.clientY - rect.top}px`);
    });
  });
}
