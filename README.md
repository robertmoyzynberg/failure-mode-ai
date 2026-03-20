# FMEA MVP (Next.js)

Single-page app: paste an idea → Claude returns **5 failure modes** with **severity (1–10)**, **triggers**, and **prevention**. **Copy full report** to clipboard. **Edge rate limit** by IP (no DB, no auth).

## Local setup

```bash
npm install
cp .env.example .env.local
```

Set `ANTHROPIC_API_KEY` in `.env.local` (from [Anthropic Console](https://console.anthropic.com/)).

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

| Variable | Required | Default |
|----------|----------|---------|
| `ANTHROPIC_API_KEY` | Yes | — |
| `ANTHROPIC_MODEL` | No | `claude-3-5-sonnet-20241022` |
| `RATE_LIMIT_MAX` | No | `10` |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` |

## Deploy (Vercel)

1. Push repo to GitHub.
2. Import in Vercel → set `ANTHROPIC_API_KEY` (and optional vars above).
3. Deploy.

## API

`POST /api/fmea` — JSON body `{ "text": "..." }` — returns `{ "report": { "overall_risk_score": 1-100, "failure_modes": [5 items with second_order_failure, ...] } }` or `{ "error": "..." }`.

Runtime: **Edge** (`app/api/fmea/route.ts`).
