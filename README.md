# LeadDesk

A small lead manager: a public enquiry form and a password-protected admin area.

**Live app:** [https://leaddesk-s5x4.onrender.com/]
**GitHub:** https://github.com/sanketkhandare420-arch/LeadDesk
**Stack:** React + Vite + Tailwind CSS (client), Node + Express (server), MongoDB Atlas (Mongoose). Deployed on Render as one web service.

## Features

- Public enquiry form: name, email, phone (Indian, 10 digits), company, budget (dropdown), message
- Validation in the browser and on the server (the server rejects bad data on its own)
- Duplicate protection: same email or phone within 24 hours updates the existing lead
- Spam protection: honeypot field and 5 submissions per IP per hour
- Admin login (password from an environment variable, signed httpOnly cookie)
- Leads newest first, search by name/email/phone, filter by budget (and status)
- Status changes (new / contacted / qualified / lost) with a timestamp for every change
- CSV export of the current filtered list
- Webhook when a lead becomes "qualified", with retries
- Daily summary endpoint `/api/cron/daily`, protected by a secret header
- 23 automated tests (validation, duplicate rule, rate limit, webhook, cron)

## How to run it locally

Requirements: Node 18+ and a MongoDB database (local or free MongoDB Atlas).

```bash
npm run install:all                  # installs server and client packages
cp server/.env.example server/.env   # Windows: copy the file by hand, then edit server/.env

# terminal 1
npm run dev:server                   # API on http://localhost:5000
# terminal 2
npm run dev:client                   # app on http://localhost:5173
```

- Enquiry form: http://localhost:5173/
- Admin: http://localhost:5173/admin

Run the tests with `npm test`. The first run downloads a small MongoDB binary used by the tests.

## Environment variables (`server/.env`)

| Name | Required | What it is |
|---|---|---|
| `MONGODB_URI` | yes | MongoDB connection string |
| `ADMIN_PASSWORD` | yes | Password for the admin area |
| `SESSION_SECRET` | yes | Random string, 32+ characters, signs the login cookie |
| `CRON_SECRET` | yes | Secret for the `x-cron-secret` header on `/api/cron/daily` |
| `WEBHOOK_URL` | no | URL that receives a POST when a lead becomes "qualified" |
| `PORT` | no | Defaults to 5000 (Render sets it itself) |
| `NODE_ENV` | no | Set to `production` when deployed (turns on secure cookies) |

No real values are stored in this repository.

## Deployment (Render)

- Build command: `npm run build`
- Start command: `npm start`
- The Express server serves the built React app, so one URL does everything.
- Daily summary: a cron-job.org job calls `GET /api/cron/daily` every morning with the header `x-cron-secret`.

## API summary

| Method and path | Who | What |
|---|---|---|
| `POST /api/leads` | public | Submit an enquiry (rate limited, honeypot, validated) |
| `POST /api/admin/login`, `/logout`, `GET /api/admin/me` | admin | Session |
| `GET /api/admin/leads?search=&budget=&status=&page=` | admin | List, newest first |
| `PATCH /api/admin/leads/:id/status` | admin | Change status (history is timestamped) |
| `GET /api/admin/leads/export.csv?search=&budget=&status=` | admin | CSV of the current filtered list |
| `GET /api/cron/daily` | secret header | Yesterday's counts by status and budget |

## How the main rules work

- **Validation:** the same rules run in the browser (`client/src/validation.js`) and on the server (`server/src/validation.js`). The server also rejects non-text values, which blocks NoSQL injection.
- **Duplicates:** a new enquiry with the same email or phone as a lead last submitted in the previous 24 hours updates that lead (`server/src/services/leads.js`).
- **Spam:** a hidden `website` field (honeypot) and a sliding-window limit of 5 submissions per IP per hour (`server/src/middleware/rateLimit.js`).
- **Admin security:** constant-time password check, signed `httpOnly`, `sameSite=strict`, `secure` (in production) cookie for 8 hours, and a login rate limit.
- **CSV:** cells starting with `= + - @` are prefixed so spreadsheets do not run them as formulas.

## Part 3 – Bug hunt

See [BUGS.md](./BUGS.md) for every bug, a one-line explanation of each, and the fixed code.

## Operations (X3)

See [OPERATIONS.md](./OPERATIONS.md): what runs automatically, how to tell if it failed, and what to do.

## Part 4 – What breaks at 50,000 leads a day and 20 staff?

At 50,000 leads a day (about 0.6 per second on average, with busy bursts), these break first:

1. **Rate limiter.** Its counters live in one server's memory, so they reset on every restart and do not work across several servers. Fix: keep the counters in Redis.
2. **Search.** A case-insensitive regex over name, email and phone scans every record and cannot use an index. Fix: prefix search with indexes, or MongoDB Atlas Search.
3. **Pagination and CSV export.** `skip/limit` slows down on deep pages, and a huge export holds one request open. Fix: cursor pagination, and build exports as a background job.
4. **Duplicate rule.** Two requests at the same moment can both create a lead. Fix: one atomic `findOneAndUpdate` with upsert.
5. **Webhook retries.** They run inside the web process and are lost on restart. Fix: a job queue such as BullMQ.

I would also run several server instances behind a load balancer and add monitoring and alerts.

## What I would improve with 2 more days

- Separate login for each staff member, with roles and an audit log of who changed what.
- Make the duplicate check atomic so two simultaneous submissions can never create two leads.
- Move the rate limiter and webhook retries to Redis and a job queue so they survive restarts.
- Send an email or Slack message to the team when a new lead arrives.
- Add a CAPTCHA, a text index for fast search, and end-to-end tests with Playwright.

## What I built with AI help

I used an AI assistant (Claude) as a coding helper on this project.

- **Generated with AI:** the first version of the backend (Express routes, Mongoose model, validation, rate limiter, duplicate logic, auth, CSV export, webhook with retries, daily summary endpoint), the React pages and Tailwind styling, the automated tests, and the drafts of OPERATIONS.md and BUGS.md.
- **Done by me:** [EDIT TO MATCH WHAT YOU REALLY DID. Example: created the MongoDB Atlas database, set up the environment variables, ran and tested every feature by hand, fixed setup and deployment errors, pushed to GitHub, deployed to Render, set up the cron job, and wrote the Part 4, X1 and X2 answers.]
- I read each file and can explain it, including `validation.js`, `services/leads.js`, `middleware/rateLimit.js`, `routes/admin.js` and `services/webhook.js`.

## X1 – End-of-day update (SOP-07)

```
Done: Built LeadDesk form and admin area (search, filter, status, CSV) | Blocked: none | Next: [YOUR NEXT TASK] | Hours: [YOUR REAL HOURS]
```

## X2 – Automation plan: daily lead summary to the team

**Trigger:** every day at 9:00 AM IST (cron-job.org schedule).

**Steps:**
1. cron-job.org calls `GET /api/cron/daily` with the `x-cron-secret` header.
2. LeadDesk returns yesterday's counts by status and budget (JSON).
3. Make (or n8n) receives the JSON and formats a short message, for example "Yesterday: 12 new leads. Qualified: 3. Budget above 10 lakh: 2."
4. Make sends the message to the team's Slack or WhatsApp group.
5. Make adds one row (date and counts) to a Google Sheet as a history log.

**Tools:** cron-job.org, the LeadDesk endpoint, Make or n8n, Slack or WhatsApp, Google Sheets.

**What a human still checks:** someone reads the message and follows up the new and qualified leads. Once a week, compare the Google Sheet with the admin page to confirm the counts match.

**How I would know it broke:**
- No message in the group by 10:00 AM means the automation failed.
- cron-job.org emails me when the call fails (401 means a wrong secret, 500 means the app is down).
- Make sends an error alert when a step fails.
- The summary includes `webhooksFailed`. If it is above 0, a qualified-lead webhook gave up and needs attention.

**Flowchart:**

```
[9:00 AM schedule]
        |
        v
[cron-job.org calls /api/cron/daily]
        |
        v
   Success? --No--> [Email alert to me] --> [Check /api/health and Render logs]
        |
       Yes
        v
[Make formats message]
        |
        v
[Send to Slack/WhatsApp] ---> [Add row to Google Sheet]
        |
        v
[Team reads and follows up leads]
```