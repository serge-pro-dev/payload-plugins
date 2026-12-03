import type { BeforeEmail } from '@payloadcms/plugin-form-builder/types'
import {
  DEFAULT_QUEUE,
  DEFAULT_RETRIES,
  queueTask,
  resolveDeliveryMode,
  withTask,
  type DeliveryMode,
} from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { Plugin, TaskConfig } from 'payload'

/**
 * Moves the emails of the form builder plugin into Payload Jobs.
 *
 * The form builder plugin sends its emails inside the request that creates the
 * submission (the visitor waits for SMTP and a failure is only logged). This
 * package uses the plugin's own `beforeEmail` option, so nothing in node_modules
 * is patched: queued emails are removed from the list the plugin sends.
 * Emails that could not be queued stay in the list and are sent directly.
 *
 *   formBuilderPlugin({ beforeEmail: createQueueBeforeEmail({ delivery }) })
 *   emailQueuePlugin({ delivery })
 */
export type EmailQueueOptions = {
  /** "sync" (default) leaves the form builder behaviour untouched. */
  delivery?: DeliveryMode
  /** Payload Jobs queue name. Defaults to "default". */
  queue?: string
}

export const SEND_FORM_EMAIL_TASK = 'sendFormEmail'

type QueuedEmail = {
  to: string
  cc?: string
  bcc?: string
  from: string
  replyTo?: string
  subject: string
  html: string
}

type SendFormEmailTask = TaskConfig<{
  input: { email: QueuedEmail }
  output: { status: string }
}>

const isString = (value: unknown): value is string => typeof value === 'string'

const sendFormEmailTask: SendFormEmailTask = {
  slug: SEND_FORM_EMAIL_TASK,
  label: 'Send form email',
  // One job per email: a retry never repeats an email that was already sent.
  inputSchema: [{ name: 'email', type: 'json', required: true }],
  outputSchema: [{ name: 'status', type: 'text' }],
  retries: DEFAULT_RETRIES,
  handler: async ({ input, req }) => {
    const email: Partial<QueuedEmail> = input.email ?? {}

    if (
      !isString(email.to) ||
      !isString(email.from) ||
      !isString(email.subject) ||
      !isString(email.html)
    ) {
      req.payload.logger.error({ msg: 'Form email job skipped: the email is incomplete.' })

      return { output: { status: 'skipped' } }
    }

    // Throws on SMTP errors, so Payload retries the job.
    await req.payload.sendEmail({
      bcc: email.bcc || undefined,
      cc: email.cc || undefined,
      from: email.from,
      html: email.html,
      replyTo: email.replyTo || undefined,
      subject: email.subject,
      to: email.to,
    })

    return { output: { status: 'sent' } }
  },
}

export const emailQueuePlugin =
  (options: EmailQueueOptions = {}): Plugin =>
  (config) =>
    resolveDeliveryMode(options.delivery) === 'queue' ? withTask(config, sendFormEmailTask) : config

/** Value for the form builder plugin's `beforeEmail` option. Undefined in sync mode. */
export const createQueueBeforeEmail = (options: EmailQueueOptions = {}): BeforeEmail | undefined => {
  if (resolveDeliveryMode(options.delivery) !== 'queue') return undefined

  const queue = options.queue ?? DEFAULT_QUEUE

  return async (emails, { req }) => {
    const notQueued: typeof emails = []

    for (const email of emails) {
      try {
        await queueTask(req, SEND_FORM_EMAIL_TASK, { email }, queue)
      } catch (error) {
        req.payload.logger.error({
          msg: `Form email: could not queue the email (${error instanceof Error ? error.message : 'unknown error'}). Sending it directly.`,
        })

        notQueued.push(email)
      }
    }

    return notQueued
  }
}
