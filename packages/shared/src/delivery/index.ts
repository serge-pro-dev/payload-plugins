import type { Config, PayloadRequest, TaskConfig } from 'payload'

/**
 * Shared helpers for plugins that call external services when a form is submitted.
 *
 * - "sync":  the service is called inside the request that creates the submission
 *            (works everywhere, nothing to set up, the visitor waits up to the timeout).
 * - "queue": a Payload Jobs task is queued and the visitor gets an immediate answer.
 *            Needs a job runner (jobs.autoRun on a VPS, a cron request on serverless).
 */
export type DeliveryMode = 'sync' | 'queue'

export const DEFAULT_QUEUE = 'default'
export const DEFAULT_TIMEOUT_MS = 8000

/** Retries for queued tasks: 15 s, 30 s, 60 s, 2 min, 4 min. */
export const DEFAULT_RETRIES = {
  attempts: 5,
  backoff: { type: 'exponential' as const, delay: 15_000 },
}

export const resolveDeliveryMode = (value: unknown): DeliveryMode =>
  value === 'queue' ? 'queue' : 'sync'

/**
 * fetch with a hard timeout. Redirects are refused: these calls go to fixed,
 * admin-configured endpoints and must never be bounced to another host.
 */
export const fetchWithTimeout = (
  url: string | URL,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
) =>
  fetch(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
  })

/**
 * Queues a task. The slug is not checked against generated Payload types so a
 * plugin works before `payload generate:types` has been run. Passing `req`
 * makes the job part of the same transaction as the submission.
 *
 * `overrideAccess: true` is required: queueing is done by the server on behalf of
 * an anonymous visitor, and jobs.access.queue only allows logged-in users.
 * Visitors cannot queue anything themselves, only these hooks do.
 * Throws when queueing fails; callers fall back to sync delivery.
 */
export async function queueTask(
  req: PayloadRequest,
  task: string,
  input: object,
  queue: string = DEFAULT_QUEUE,
): Promise<void> {
  const jobs = req.payload.jobs as unknown as {
    queue: (args: Record<string, unknown>) => Promise<unknown>
  }

  await jobs.queue({ input, overrideAccess: true, queue, req, task })
}

/** Returns a copy of the config with one more Payload Jobs task registered. */
export const withTask = (config: Config, task: TaskConfig<any>): Config => ({
  ...config,
  jobs: {
    ...config.jobs,
    tasks: [...(config.jobs?.tasks || []), task],
  },
})
