const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9().\-\s]{7,20}$/;

export function clip(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export function requiredEmail(value: unknown): string {
  const email = clip(value, 120).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email.");
  return email;
}

export function requiredPhone(value: unknown): string {
  const phone = clip(value, 20);
  if (!PHONE_RE.test(phone)) throw new Error("Enter a valid phone number.");
  return phone;
}

export function safeHttpsUrl(value: unknown, fallback: string): string {
  const raw = clip(value, 300);
  if (!raw) return fallback;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Link must be an https URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Link must be an https URL.");
  }
  return url.toString();
}

const hits = new Map<string, number[]>();

export function allowRequest(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [bucket, stamps] of hits) {
      if (stamps.every((stamp) => now - stamp >= windowMs)) hits.delete(bucket);
    }
  }
  return true;
}

export function clientKey(request: Request, fallback = "local"): string {
  return request.headers.get("cf-connecting-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || fallback;
}
