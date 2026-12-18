# Dev Interview Prep API

AI-powered interview question generator for developers. Pick a topic, pick a level — get 10 fresh questions with model answers, download as PDF, track what you've practiced.

**10x claim:** Finding and preparing quality interview questions used to take 30–60 minutes of Googling. Now it takes 5 seconds.

## Concepts implemented

| # | Concept | Where |
|---|---------|-------|
| 1 | API endpoints | `src/routes/` — auth, questions, PDF, practice log |
| 2 | Database | Postgres via Supabase — `src/db/schema.sql` |
| 3 | Authentication | Supabase Auth + bearer middleware — `src/middleware/auth.js` |
| 4 | Cron job | Daily question bank refresh + hourly cache clean — `src/services/cron.js` |
| 5 | Reporting — PDF | PDF export of any question set — `src/services/pdf.js` |
| 6 | Caching | DB-backed cache with TTL — `src/services/cache.js` |
| 7 | LLM integration | OpenRouter/GPT-4o-mini with cost log — `src/services/llm.js` |

## Stack

- Node.js + Express 5
- Vanilla HTML, CSS, and JavaScript frontend
- Postgres (Supabase free tier)
- Supabase Auth
- OpenRouter (free tier — no credit card)
- PDFKit
- node-cron

## Setup

### 1. Create free accounts
- [Supabase](https://supabase.com) — free project
- [OpenRouter](https://openrouter.ai) — free API key (GPT-4o-mini costs ~$0.00015/question set)

### 2. Clone and install
```bash
git clone https://github.com/Yonas19/dev-interview-prep
cd dev-interview-prep
npm install
```

### 3. Configure
```bash
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY, DATABASE_URL, OPENROUTER_API_KEY
```

### 4. Run schema + seed
```bash
npm run seed
```

### 5. Start
```bash
npm start
```

Open `http://localhost:3001` to use the browser-based API console. The
frontend includes signup/login, question generation, saved question sets,
PDF downloads, practice tracking, health checks, and LLM cost stats.

## API — 5-minute demo path

```bash
# 1. Sign up
curl -X POST http://localhost:3001/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"secret123"}'

# 2. Log in — copy the access_token
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"secret123"}'

# 3. Generate questions (uses cache on repeat)
curl -X POST http://localhost:3001/questions/generate \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json" \
  -d '{"topic":"JavaScript","difficulty":"junior","count":10}'

# 4. Download PDF (open in browser or save)
curl http://localhost:3001/questions/1/pdf \
  -H "Authorization: Bearer <your-token>" \
  --output questions.pdf

# 5. Mark a question as practiced
curl -X POST http://localhost:3001/questions/1/practice \
  -H "Authorization: Bearer <your-token>" \
  -H "Content-Type: application/json" \
  -d '{"question_index":0}'

# 6. View LLM cost log
curl http://localhost:3001/questions/stats/cost \
  -H "Authorization: Bearer <your-token>"
```

## Non-goal

No frontend UI. This is a pure API — it is designed to be consumed by a frontend or mobile app, not to be a finished product with buttons.

## Future ideas

- Email digest of practiced questions (nodemailer)
- Difficulty progression tracking
- Shareable question sets
