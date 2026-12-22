# LeadDesk

A small lead manager: a public enquiry form and a password-protected admin area.

**Live app:** `<paste your deployed URL>`  
**Stack:** React + Vite + Tailwind CSS (client), Node + Express (server), MongoDB (Mongoose).

## How to run it locally

You need Node 18+ and a MongoDB (local, or a free MongoDB Atlas cluster).

```bash
npm run install:all                      # installs server + client packages
cp server/.env.example server/.env       # then edit server/.env (Windows: copy the file by hand)

# terminal 1
npm run dev:server                       # API on http://localhost:5000
# terminal 2
npm run dev:client                       # app on http://localhost:5173
```

- Enquiry form: http://localhost:5173/
- Admin: http://localhost:5173/admin

Run the tests: `npm test`. (The first run downloads a small MongoDB binary for the tests.)

## Environment variables (`server/.env`)

| Name | Required | What it is |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `ADMIN_PASSWORD` | yes | Password for the admin area |
| `SESSION_SECRET` | yes | Random string, 32+ characters, signs the login cookie |
| `CRON_SECRET` | yes | Secret for the `x-cron-secret` header on `/api/cron/daily` |
| `WEBHOOK_URL` | no | URL that receives a POST when a lead becomes "qualified" |
| `PORT` | no | Defaults to 5000 |
| `NODE_ENV` | no | Set to `production` when deployed (turns on secure cookies) |

## Deploy on Render (one service)

1. Create a free MongoDB Atlas cluster, make a database user, and allow network access from anywhere (0.0.0.0/0). Copy the connection string.
2. Push this repo to GitHub.
3. Render → New → Web Service → pick the repo.
   - Build command: `npm run build`
   - Start command: `npm start`
   - Environment: add every variable from the table above, with `NODE_ENV=production`.
4. The Express server serves the built React app, so one URL does everything.
5. For the daily summary, create a job at cron-job.org (or similar) that calls
   `GET https://<your-app>/api/cron/daily` with the header `x-cron-secret: <CRON_SECRET>` every morning.

## API summary

| Method and path | Who | What |
|---|---|---|
| `POST /api/leads` | public | Submit an enquiry (rate limited, honeypot, validated) |
| `POST /api/admin/login`, `/logout`, `GET /api/admin/me` | admin | Session |
| `GET /api/admin/leads?search=&budget=&status=&page=` | admin | List, newest first |
| `PATCH /api/admin/leads/:id/status` | admin | Change status (history is timestamped) |
| `GET /api/admin/leads/export.csv?search=&budget=&status=` | admin | CSV of the current filtered list |
| `GET /api/cron/daily` | secret header | Yesterday's counts by status and budget |

## How the rules work

- **Validation:** same rules in the browser (`client/src/validation.js`) and on the server (`server/src/validation.js`). The server is the one that is enforced; it also rejects non-string values (NoSQL injection).
- **Duplicates:** a new enquiry with the same email *or* phone as a lead last submitted in the previous 24 hours updates that lead (`server/src/services/leads.js`).
- **Spam:** a hidden `website` field (honeypot) and 5 submissions per IP per hour (`server/src/middleware/rateLimit.js`).
- **Admin login:** password from `ADMIN_PASSWORD`, compared in constant time, session in a signed `httpOnly`, `sameSite=strict`, `secure` (in production) cookie, 8 hours, with a login rate limit.
- **CSV:** cells that start with `= + - @` are prefixed so spreadsheets do not run them as formulas.

## Part 4 – Design question (max 200 words)

> **Write this yourself, in your own words.** Points to think through:
> - What breaks first at 50,000 leads/day (~0.6 per second average, but bursts)? Think about the in-memory rate limiter, the regex search with no text index, offset pagination, the CSV export size, and one Node process.
> - What would you change? (Redis for counters, a text/prefix index or Atlas Search, cursor pagination, background jobs for exports and webhooks, more than one server instance, a unique/compound index plus an atomic upsert for the duplicate rule.)

## What I would improve with 2 more days

> **Write this yourself.** Ideas: atomic upsert for the duplicate rule, a persistent webhook queue, per-staff accounts instead of one password, audit log, CAPTCHA, email notification on new lead, E2E tests with Playwright.

## What I built with AI help

> **Write this yourself, honestly and exactly.** List each part (server, client, tests, docs, deployment) and say what the AI generated and what you changed or wrote. You must be able to explain every line on the call.
