/**
 * In-memory sliding-window rate limiter per IP.
 * Edge: each isolate has its own Map — good enough for MVP abuse reduction.
 */
const buckets = new Map<string, number[]>();

function getWindowMs(): number {
  const raw = process.env.RATE_LIMIT_WINDOW_MS;
  const n = raw ? Number.parseInt(raw, 10) : 60_000;
  return Number.isFinite(n) && n > 0 ? n : 60_000;
}

function getMax(): number {
  const raw = process.env.RATE_LIMIT_MAX;
  const n = raw ? Number.parseInt(raw, 10) : 10;
  return Number.isFinite(n) && n > 0 ? n : 10;
}

export function rateLimit(ip: string): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = getWindowMs();
  const max = getMax();

  const prev = buckets.get(ip) ?? [];
  const recent = prev.filter((t) => now - t < windowMs);
  recent.push(now);
  buckets.set(ip, recent);

  if (recent.length <= max) {
    return { ok: true };
  }

  const oldestInWindow = recent[0];
  const retryAfterMs = windowMs - (now - oldestInWindow);
  const retryAfterSec = Math.max(1, Math.ceil(retryAfterMs / 1000));
  return { ok: false, retryAfterSec };
}
