// Optional Vercel serverless proxy so the AI analyst works for every visitor without exposing a key.
// Set GEMINI_API_KEY in Vercel → Project → Settings → Environment Variables. Optional: GEMINI_MODEL to force a model.
const { guard } = require('./_guard');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY) });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (!guard(req, res)) return;
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server' });
  let payload = req.body;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); } }
  const model = String(process.env.GEMINI_MODEL || (payload && payload.model) || 'gemini-flash-latest');
  if (!/^[a-z0-9.\-]{3,60}$/i.test(model)) return res.status(400).json({ error: 'Invalid model name' });
  const body = payload && payload.body;
  if (!body || !Array.isArray(body.contents)) return res.status(400).json({ error: 'Missing body.contents' });
  if (JSON.stringify(body).length > 400000) return res.status(413).json({ error: 'Request too large' });
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({ error: { message: 'Upstream returned non-JSON' } }));
    return res.status(r.status).json(j);
  } catch (e) {
    return res.status(502).json({ error: { message: 'Upstream request failed: ' + e.message } });
  }
};
