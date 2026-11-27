// Vercel serverless proxy for OpenRouter (main AI model). Gemini (/api/gemini) is the automatic fallback.
// Set OPENROUTER_API_KEY in Vercel → Project → Settings → Environment Variables. Optional: OPENROUTER_MODEL (default openai/gpt-4o-mini).
const { guard } = require('./_guard');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, configured: Boolean(process.env.OPENROUTER_API_KEY), model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  if (!guard(req, res)) return;
  if (!process.env.OPENROUTER_API_KEY) return res.status(500).json({ error: 'OPENROUTER_API_KEY is not set on the server' });
  let payload = req.body;
  if (typeof payload === 'string') { try { payload = JSON.parse(payload); } catch (e) { return res.status(400).json({ error: 'Invalid JSON' }); } }
  const body = payload && payload.body;
  if (!body || !Array.isArray(body.messages)) return res.status(400).json({ error: 'Missing body.messages' });
  const model = String(process.env.OPENROUTER_MODEL || body.model || 'openai/gpt-4o-mini');
  if (!/^[a-z0-9._:\/\-]{3,100}$/i.test(model)) return res.status(400).json({ error: 'Invalid model name' });
  body.model = model;
  if (JSON.stringify(body).length > 400000) return res.status(413).json({ error: 'Request too large' });
  try {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.OPENROUTER_API_KEY, 'HTTP-Referer': 'https://' + (req.headers.host || 'campusfest.vercel.app'), 'X-Title': 'CampusFest Growth Center' },
      body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({ error: { message: 'Upstream returned non-JSON' } }));
    return res.status(r.status).json(j);
  } catch (e) {
    return res.status(502).json({ error: { message: 'Upstream request failed: ' + e.message } });
  }
};
