const params = new URLSearchParams(window.location.search);
const token = params.get("token") || "";
const DRAFT_WAIT_MS = 1200;
let rating = 0;
let page = null;
let openingGoogle = false;

const RATING_WORDS = ["", "Poor", "Fair", "Okay", "Great", "Outstanding"];
const STAR_PATH = "m12 2.6 2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45l-5.8 3.05 1.1-6.45-4.7-4.6 6.5-.95z";

function setResult(text, isError = false) {
  const el = document.getElementById("result");
  el.textContent = text;
  el.classList.toggle("is-error", isError);
  el.classList.toggle("sr-only", !isError);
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

function setRatingWord(value) {
  const word = document.getElementById("rate-word");
  word.textContent = RATING_WORDS[value] || "";
  word.classList.toggle("is-high", value >= 4);
  word.classList.toggle("is-low", value > 0 && value <= 3);
}

function previewStars(value) {
  document.querySelectorAll("#stars .star").forEach((star) => {
    star.classList.toggle("is-preview", value > 0 && Number(star.dataset.rating) <= value);
  });
  setRatingWord(value || rating);
}

function renderStars() {
  const root = document.getElementById("stars");
  root.classList.remove("is-loading");
  root.classList.toggle("is-low", rating > 0 && rating <= 3);
  root.innerHTML = [1, 2, 3, 4, 5].map((value) => `
    <button type="button" class="star ${rating >= value ? "is-on" : ""}" data-rating="${value}" aria-label="${value} star${value === 1 ? "" : "s"}, ${RATING_WORDS[value]}" aria-pressed="${rating === value}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>
    </button>
  `).join("");
  root.querySelectorAll("button").forEach((button) => {
    const value = Number(button.dataset.rating);
    button.onclick = () => chooseRating(value);
    button.onmouseenter = () => previewStars(value);
    button.onfocus = () => previewStars(value);
    button.onblur = () => previewStars(0);
  });
  root.onmouseleave = () => previewStars(0);
  setRatingWord(rating);
}

function setGoogleLink() {
  const link = document.getElementById("google-link");
  if (!page?.googleReviewUrl || rating < 4) {
    link.removeAttribute("href");
    link.classList.add("hidden");
    return;
  }
  link.href = page.googleReviewUrl;
  link.classList.remove("hidden");
}

function restartProgress() {
  const bar = document.querySelector("#high-panel .c-progress span");
  if (!bar) return;
  bar.style.animation = "none";
  void bar.offsetWidth;
  bar.style.animation = "";
}

async function copyText(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard access is optional; Google still opens.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch {
    return false;
  }
}

function waitForDraft(draftPromise) {
  return Promise.race([
    draftPromise,
    new Promise((resolve) => {
      window.setTimeout(() => resolve(null), DRAFT_WAIT_MS);
    }),
  ]);
}

function recordGoogleClick(draft) {
  return fetch(`/api/feedback/${encodeURIComponent(token)}/google-click`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ rating, comment: "", draft: draft || "" }),
  }).catch(() => {
    // Opening Google still matters more than click tracking.
  });
}

function openGoogleReview() {
  if (!page?.googleReviewUrl || rating < 4) return;
  window.location.assign(page.googleReviewUrl);
}

async function chooseRating(value) {
  rating = value;
  renderStars();
  const high = document.getElementById("high-panel");
  const low = document.getElementById("private-form");
  document.getElementById("private-done").classList.add("hidden");
  if (value <= 3) {
    openingGoogle = false;
    high.classList.add("hidden");
    low.classList.remove("hidden");
    if (page) {
      page.googleReviewUrl = undefined;
      page.showGoogle = false;
    }
    setGoogleLink();
    setResult("Private note opened. Only the owner will read it.");
    window.setTimeout(() => document.getElementById("comment").focus({ preventScroll: true }), 320);
    low.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    return;
  }

  low.classList.add("hidden");
  high.classList.remove("hidden");
  restartProgress();
  setGoogleLink();
  setResult("Opening Google…");
  if (openingGoogle) return;
  openingGoogle = true;
  try {
    const draftPromise = api(`/api/feedback/${encodeURIComponent(token)}/draft`, {
      method: "POST",
      body: JSON.stringify({ rating: value, comment: "" }),
    }).catch(() => null);
    const access = await api(`/api/feedback/${encodeURIComponent(token)}?rating=${value}`);
    page = { ...page, ...access };
    setGoogleLink();
    if (!page.googleReviewUrl) {
      throw new Error("The Google review page is available after a 4 or 5 star rating.");
    }
    const draftResult = await waitForDraft(draftPromise);
    const draft = typeof draftResult?.draft === "string" ? draftResult.draft.trim() : "";
    if (draft) await copyText(draft);
    recordGoogleClick(draft);
    openGoogleReview();
  } catch (error) {
    openingGoogle = false;
    setResult(error.message, true);
  }
}

function monogram(name) {
  return String(name || "")
    .replace(/&/g, " ")
    .split(/\s+/)
    .filter((part) => part && !/^(remodeling|llc|inc|co)$/i.test(part))
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "•";
}

function showInvalid(message) {
  const line = document.getElementById("job-line");
  line.classList.remove("sk");
  line.textContent = message;
  const stars = document.getElementById("stars");
  stars.classList.remove("is-loading");
  stars.closest(".rate").classList.add("hidden");
}

async function load() {
  if (!token) {
    showInvalid("Open this page from a review request link.");
    return;
  }
  page = await api(`/api/feedback/${encodeURIComponent(token)}`);
  document.getElementById("company").textContent = page.company;
  document.getElementById("monogram").textContent = monogram(page.company);
  document.title = `How did the job go? · ${page.company}`;
  const line = document.getElementById("job-line");
  line.classList.remove("sk");
  line.textContent = `${page.customer} · ${page.job}`;
  renderStars();
}

document.getElementById("google-link").addEventListener("click", (event) => {
  if (!page?.googleReviewUrl || rating < 4) {
    event.preventDefault();
    return;
  }
  recordGoogleClick("");
});

const commentField = document.getElementById("comment");
commentField.addEventListener("input", () => {
  document.getElementById("comment-count").textContent = String(commentField.value.length);
});

document.getElementById("private-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = document.getElementById("private-submit");
  const comment = commentField.value;
  if (!comment.trim()) {
    setResult("Write a few words so the owner knows what to fix.", true);
    commentField.focus();
    return;
  }
  const label = submit.innerHTML;
  submit.disabled = true;
  submit.innerHTML = `Sending… <span class="spin" aria-hidden="true"></span>`;
  try {
    const result = await api(`/api/feedback/${encodeURIComponent(token)}`, {
      method: "POST",
      body: JSON.stringify({ rating, comment }),
    });
    setResult(result.message);
    form.classList.add("hidden");
    const done = document.getElementById("private-done");
    if (result.message) document.getElementById("done-line").textContent = result.message;
    done.classList.remove("hidden");
    done.focus({ preventScroll: true });
  } catch (error) {
    setResult(error.message, true);
  } finally {
    submit.disabled = false;
    submit.innerHTML = label;
  }
});

load().catch((error) => {
  showInvalid(error.message);
});
