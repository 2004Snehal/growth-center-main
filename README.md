# CampusFest Growth Center

Single-page attendee-growth dashboard: funnel analytics, diagnosis, budget planning, task management and an embedded AI growth analyst.

**Live:** https://growth-center-main.vercel.app

## Stack

- `index.html`: the whole front end (no build step).
- `api/openrouter.js`: Vercel serverless proxy to OpenRouter (main AI model).
- `api/gemini.js`: Vercel serverless proxy to Google Gemini (fallback).
- `api/_guard.js`: shared origin check and per-IP rate limit for both proxies.

## Environment variables

Copy `.env.example` to `.env` for local work, or set the variables in Vercel → Project → Settings → Environment Variables.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `OPENROUTER_API_KEY` | Yes | none | Main AI model |
| `GEMINI_API_KEY` | Yes | none | Fallback AI model |
| `OPENROUTER_MODEL` | No | `openai/gpt-4o-mini` | Override OpenRouter model |
| `GEMINI_MODEL` | No | `gemini-flash-latest` | Override Gemini model |
| `ALLOWED_ORIGINS` | No | deployment host | Extra origins allowed to call `/api/*` |
| `RATE_LIMIT_PER_MINUTE` | No | `20` | AI requests per IP per minute |

Check configuration with `GET /api/openrouter` and `GET /api/gemini`; each returns `configured: true|false`.

## Local development

Requires Node.js 18+ and the Vercel CLI.

```bash
npm i -g vercel
cp .env.example .env   # fill in keys
npm run dev            # http://localhost:3000
```

## Deploy

```bash
vercel --prod
```

Or import the GitHub repo in Vercel; every push to `main` deploys.

## Security notes

- API keys live only in server env vars; never commit `.env`.
- The rate limit is in-memory per instance. For a hard limit, add a Vercel WAF rule or a shared store (e.g. Upstash Redis).
- Users may also paste their own key in the app's "AI & settings"; it is stored only in their browser's `localStorage`.
