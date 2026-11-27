// Shared request guard for the AI proxies. Files prefixed with "_" are not deployed as routes by Vercel.
// - Origin check: only the deployment's own host (plus ALLOWED_ORIGINS) may call the proxy from a browser.
// - Rate limit: best-effort, per warm instance, per client IP. Use Vercel WAF / Upstash for a hard limit.

const WINDOW_MS = 60_000;
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_PER_MINUTE) || 20;
const hits = new Map();

function allowedOrigins(req) {
  const list = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const host = req.headers.host;
  if (host) {
    list.push(`https://${host}`);
    if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) list.push(`http://${host}`);
  }
  if (process.env.VERCEL_URL) list.push(`https://${process.env.VERCEL_URL}`);
  return list;
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : String(fwd || '')).split(',')[0].trim() || 'unknown';
}

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_REQUESTS;
}

// Returns true if the request may proceed; otherwise sends the error response and returns false.
function guard(req, res) {
  const origin = req.headers.origin;
  // Browsers always send Origin on POST; a missing one means a script, not the app.
  if ((req.method === 'POST' && !origin) || (origin && !allowedOrigins(req).includes(origin.replace(/\/$/, '')))) {
    res.status(403).json({ error: 'Origin not allowed' });
    return false;
  }
  if (rateLimited(clientIp(req))) {
    res.setHeader('Retry-After', String(WINDOW_MS / 1000));
    res.status(429).json({ error: 'Too many requests, try again in a minute' });
    return false;
  }
  return true;
}

module.exports = { guard };
