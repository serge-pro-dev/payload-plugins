# Form delivery: sync and queue

[Русская версия](./DELIVERY.ru.md)

Telegram, Bitrix24 and the form builder emails are sent when a form is submitted.
Two modes, chosen with one environment variable and passed to the plugins:

```ts
import { resolveDeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'

const delivery = resolveDeliveryMode(process.env.FORM_DELIVERY) // 'sync' | 'queue'

formBuilderPlugin({ beforeEmail: createQueueBeforeEmail({ delivery }) }),
telegramPlugin({ delivery }),
bitrix24Plugin({ delivery }),
emailQueuePlugin({ delivery }),
```

| `FORM_DELIVERY` | What happens | Needs |
|---|---|---|
| `sync` (default) | sent inside the form request; every call has a timeout | nothing |
| `queue` | a Payload Jobs task is queued, the visitor gets an immediate answer, failures are retried | a job runner (below) |

## Timeouts (both modes)

- Telegram and Bitrix24 requests: 8 s (`timeoutMs` plugin option), redirects are refused.
- SMTP is configured in your email adapter. Set short timeouts there, nodemailer's defaults are
  minutes long (`connectionTimeout: 10_000`, `greetingTimeout: 10_000`, `socketTimeout: 20_000`).
- In sync mode Telegram notifications of one form are sent in parallel.

## Bitrix24 webhook allowlist

The webhook URL is entered in the admin panel and called by the server. Only https
URLs on Bitrix24 cloud domains (`*.bitrix24.ru`, `.com`, `.by`, `.kz`, ...) are accepted.
For self-hosted Bitrix24 or other domains set `BITRIX24_ALLOWED_HOSTS` (comma separated,
`crm.example.com` or `*.example.com`) or pass `bitrix24Plugin({ allowedHosts: [...] })`.
The same check protects the field picker endpoint (`/api/bitrix24/fields`).

## Queue mode

1. Set `FORM_DELIVERY=queue`.
2. Create the database migration: the tasks are new values of `payload-jobs.taskSlug`
   (`pnpm payload migrate:create`, then `pnpm payload migrate`). In development,
   schema push does it. Run `pnpm generate:types` afterwards.
3. Let Payload run jobs. Add the access rule and, for a long-running server, the auto runner
   to `buildConfig`:

```ts
jobs: {
  access: {
    run: ({ req }) => {
      if (req.user) return true

      const secret = process.env.CRON_SECRET
      if (!secret) return false

      return req.headers.get('authorization') === `Bearer ${secret}`
    },
  },
  // VPS / Docker only, see below.
  ...(process.env.JOBS_AUTORUN === 'true'
    ? { autoRun: [{ cron: process.env.JOBS_CRON || '*/10 * * * * *', limit: 10, queue: 'default' }] }
    : {}),
  tasks: [],
},
```

The plugins register their own tasks; keep `tasks: []` or add yours.

### VPS / Docker (one long-running Node process)

```env
FORM_DELIVERY=queue
JOBS_AUTORUN=true
# JOBS_CRON=*/10 * * * * *   (default: every 10 seconds)
```

The runner is a cron inside the Payload process, no operating system cron needed
(identical on Windows and Linux). With several instances, Payload's job lease
prevents a job from running twice.

### Vercel / serverless

`JOBS_AUTORUN` must stay off there. Call the run endpoint on a schedule with the
`CRON_SECRET` (the `jobs.access.run` rule above accepts it):

```json
{ "crons": [{ "path": "/api/payload-jobs/run", "schedule": "* * * * *" }] }
```

Vercel Cron sends `Authorization: Bearer $CRON_SECRET` when the `CRON_SECRET`
variable exists. The allowed schedule depends on the Vercel plan; on plans with a
low frequency limit stay on `sync`. Any other scheduler (GitHub Actions, an external
cron service) works too: `GET /api/payload-jobs/run` with the same header.

## Behaviour in queue mode

- One job per Telegram notification, per Bitrix24 delivery and per email, so a retry
  never repeats something that was already sent.
- Retries: 5 attempts, 15 s doubling each time. Permanent errors (wrong Telegram token,
  invalid or not allowed Bitrix24 webhook) are logged and not retried.
- Bitrix24: every item is created with `ORIGINATOR_ID` / `ORIGIN_ID` (submission id + integration row)
  and each attempt first looks for an existing item, so a request that timed out but
  reached Bitrix24 does not create a duplicate lead.
- UTM data is read from the visitor's cookies when the form is submitted and stored in
  the job; a background job has no cookies of its own.
- Secrets (bot token, webhook URL) are not stored in jobs: the form is loaded again when
  the job runs. Email jobs do contain the email text; completed jobs are deleted by
  Payload, failed ones stay in `payload-jobs` for inspection.
- If queueing itself fails (for example the migration was not applied), the item is sent
  directly instead and an error is logged.
- Integrations switched off with the **Enabled** checkbox are skipped, including jobs that
  were already queued.
