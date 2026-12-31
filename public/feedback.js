const params = new URLSearchParams(window.location.search);
const token = params.get("token") || "";
let rating = 0;
let page = null;

function setResult(text) {
  document.getElementById("result").textContent = text;
}

function showToast() {
  const toast = document.getElementById("toast");
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2400);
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

function setGoogleLinks() {
  if (!page) return;
  document.getElementById("google-link").href = page.googleReviewUrl;
  document.getElementById("google-link-low").href = page.googleReviewUrl;
}

async function chooseRating(value) {
  rating = value;
  renderStars();
  const high = document.getElementById("high-panel");
  const low = document.getElementById("private-form");
  if (value <= 3) {
    high.classList.add("hidden");
    low.classList.remove("hidden");
    setResult("Tell the owner directly. A public Google review stays available.");
  } else {
    low.classList.add("hidden");
    high.classList.remove("hidden");
    setResult("Add a short note if you want a draft, then continue to Google.");
  }
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

async function load() {
  if (!token) {
    document.getElementById("job-line").textContent = "Open this page from a review request link.";
    return;
  }
  page = await api(`/api/feedback/${encodeURIComponent(token)}`);
  document.getElementById("company").textContent = page.company;
  document.getElementById("job-line").textContent = `${page.customer} · ${page.job}`;
  setGoogleLinks();
  renderStars();
}

document.getElementById("draft-btn").addEventListener("click", async () => {
  try {
    setResult("Writing a draft in your words…");
    const result = await api(`/api/feedback/${encodeURIComponent(token)}/draft`, {
      method: "POST",
      body: JSON.stringify({
        rating,
        comment: document.getElementById("high-comment").value,
      }),
    });
    document.getElementById("draft").value = result.draft;
    document.getElementById("draft-wrap").classList.remove("hidden");
    setResult(`Draft ready · ${result.source}. Edit it if you want, then copy it to Google.`);
  } catch (error) {
    setResult(error.message);
  }
});

document.getElementById("copy-google").addEventListener("click", async () => {
  const draft = document.getElementById("draft").value.trim();
  if (!draft) {
    setResult("Write or edit the draft before opening Google.");
    return;
  }
  const googleWindow = window.open(page.googleReviewUrl, "_blank");
  try {
    await copyText(draft);
    showToast();
    await api(`/api/feedback/${encodeURIComponent(token)}/google-click`, {
      method: "POST",
      body: JSON.stringify({
        rating,
        comment: document.getElementById("high-comment").value,
        draft,
      }),
    });
    if (!googleWindow) window.location.assign(page.googleReviewUrl);
    setResult("Copied, just paste it on Google. You publish the review yourself.");
  } catch (error) {
    setResult(error.message);
  }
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
