# LeadDesk operations guide

For non-developers. You do not need to read any code.

## What runs automatically

| What | When it runs | What it does |
|---|---|---|
| **Qualified-lead webhook** | The moment someone changes a lead's status to **qualified** | Sends the lead's details to another system (the address saved as `WEBHOOK_URL`). If the other system does not answer, LeadDesk tries again 4 more times (after 1 s, 5 s, 15 s, 60 s). |
| **Daily summary** | Every morning, started by the scheduler (cron-job.org or similar) | Returns yesterday's new leads, counted by status and by budget. |
| **Spam protection** | On every enquiry | Silently ignores bots; blocks anyone sending more than 5 enquiries an hour. |

## How to tell if something failed

**Webhook**
- In the admin list, a lead shows a red **"Webhook failed"** note under its status.
- The daily summary has a `webhooksFailed` number. It should be **0**. Any higher number means at least one failure.

**Daily summary**
- Open the scheduler (cron-job.org) and look at the job's history. A red or missing entry for today means it did not run or got an error.
- A response of `401` means the secret is wrong. A response of `500` or no response means the app is down.
- If no summary arrives by 10:00 AM, treat it as failed.

**The app itself**
- Open `https://<your-app>/api/health`. You should see `{"ok":true}`. If not, the app is down.

## What to do

| Problem | What to do |
|---|---|
| "Webhook failed" on a lead | 1. Check the receiving system is online and the `WEBHOOK_URL` is right (Render → Environment). 2. Set the lead to **contacted**, then back to **qualified**. This sends the webhook again. |
| `webhooksFailed` is not 0 | Find the leads with the red note and do the same as above. |
| Daily summary job shows 401 | The `x-cron-secret` header does not match `CRON_SECRET` in Render. Copy it again. |
| Daily summary job shows 500 or times out | Open `/api/health`. If it fails, open Render → the service → Logs and send the last 20 lines to the developer. Free Render services sleep when idle; the first call can take about a minute. |
| Admin cannot log in | Check the password in Render → Environment (`ADMIN_PASSWORD`). After 10 wrong tries wait 15 minutes. |
| Real customers say the form does not work | Ask whether they sent more than 5 enquiries from the same network in an hour (they are blocked for that hour). Otherwise check `/api/health`. |

## Who to contact

If a fix above does not work, contact the developer and include: what you were doing, the time, and a screenshot.
