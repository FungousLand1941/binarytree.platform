// Best-effort per-IP rate limiting for public API routes. State is kept
// in-memory per serverless instance, so it resets on cold start and isn't
// shared across instances — it's a deterrent against casual abuse/cost
// blowouts, not a hard guarantee. For durable, cross-instance limiting,
// back this with a shared store (e.g. Upstash Redis) instead.
const buckets = new Map();
const MAX_TRACKED_BUCKETS = 5000;

function clientIp(request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

function sweepExpired(now) {
  for (const [key, bucket] of buckets) {
    if (now - bucket.start > bucket.windowMs) buckets.delete(key);
  }
}

export function rateLimit(request, { key, limit = 30, windowMs = 5 * 60 * 1000 } = {}) {
  const now = Date.now();
  if (buckets.size > MAX_TRACKED_BUCKETS) sweepExpired(now);

  const bucketKey = `${key}:${clientIp(request)}`;
  const bucket = buckets.get(bucketKey);

  if (!bucket || now - bucket.start > windowMs) {
    buckets.set(bucketKey, { start: now, count: 1, windowMs });
    return { limited: false };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return { limited: true, retryAfterSeconds: Math.ceil((bucket.windowMs - (now - bucket.start)) / 1000) };
  }
  return { limited: false };
}
