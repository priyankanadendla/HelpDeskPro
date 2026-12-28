function createRateLimiter({ windowMs = 60_000, max = 60, keyGenerator = (req) => req.ip } = {}) {
  if (!Number.isFinite(windowMs) || windowMs < 1) throw new TypeError('windowMs must be a positive number.');
  if (!Number.isInteger(max) || max < 1) throw new TypeError('max must be a positive integer.');

  const buckets = new Map();
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, Math.min(windowMs, 60_000));
  cleanupInterval.unref?.();

  function middleware(req, res, next) {
    const key = String(keyGenerator(req) || 'unknown');
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    res.setHeader('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    return next();
  }

  middleware.reset = (key) => buckets.delete(String(key));
  middleware.close = () => clearInterval(cleanupInterval);
  return middleware;
}

module.exports = { createRateLimiter };
