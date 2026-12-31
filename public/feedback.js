const params = new URLSearchParams(window.location.search);
const token = params.get("token") || "";
const DRAFT_WAIT_MS = 1200;
let rating = 0;
let page = null;
let openingGoogle = false;

function setResult(text) {
  document.getElementById("result").textContent = text;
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

function renderStars() {
  const root = document.getElementById("stars");
  root.innerHTML = [1, 2, 3, 4, 5].map((value) => `
    <button type="button" class="star ${rating >= value ? "is-on" : ""}" data-rating="${value}" aria-label="${value} stars" aria-pressed="${rating === value}">★</button>
  `).join("");
  root.querySelectorAll("button").forEach((button) => {
    button.onclick = () => chooseRating(Number(button.dataset.rating));
  });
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
  if (value <= 3) {
    openingGoogle = false;
    high.classList.add("hidden");
    low.classList.remove("hidden");
    if (page) {
      page.googleReviewUrl = undefined;
      page.showGoogle = false;
    }
    setGoogleLink();
    setResult("Tell the owner directly, we'll make it right.");
    return;
  }

  low.classList.add("hidden");
  high.classList.remove("hidden");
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
    setResult(error.message);
  }
}

async function load() {
  if (!token) {
    document.getElementById("job-line").textContent = "Open this page from a review request link.";
    return;
  }
  page = await api(`/api/feedback/${encodeURIComponent(token)}`);
  document.getElementById("company").textContent = page.company;
  document.getElementById("job-line").textContent = `${page.customer} · ${page.job}`;
  renderStars();
}

document.getElementById("google-link").addEventListener("click", (event) => {
  if (!page?.googleReviewUrl || rating < 4) {
    event.preventDefault();
    return;
  }
  recordGoogleClick("");
});

document.getElementById("private-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const comment = document.getElementById("comment").value;
    const result = await api(`/api/feedback/${encodeURIComponent(token)}`, {
      method: "POST",
      body: JSON.stringify({ rating, comment }),
    });
    setResult(result.message);
  } catch (error) {
    setResult(error.message);
  }
});

load().catch((error) => {
  document.getElementById("job-line").textContent = error.message;
});
