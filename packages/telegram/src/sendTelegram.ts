import {
  DEFAULT_QUEUE,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_MS,
  fetchWithTimeout,
  queueTask,
  resolveDeliveryMode,
} from '@serge-pro-dev/payload-plugins-shared/delivery'
import { isEnabled } from '@serge-pro-dev/payload-plugins-shared/enabled'
import {
  readAttribution,
  sanitizeTouch,
  type AttributionTouch,
  type AttributionTouchName,
} from '@serge-pro-dev/payload-plugins-shared/utm'
import type { CollectionAfterChangeHook, TaskConfig } from 'payload'

import type {
  TelegramConfig,
  TelegramFormField,
  TelegramJobInput,
  TelegramPluginOptions,
  TelegramSubmissionItem,
} from './types.js'
import { getTelegramUTMFromTouches } from './utm.js'

export const TELEGRAM_TASK_SLUG = 'sendTelegramNotification'

type Touches = Record<AttributionTouchName, AttributionTouch | null>

type SendResult = { ok: true } | { ok: false; reason: string; retryable: boolean }

const isConfigured = (config: TelegramConfig) =>
  isEnabled(config.enabled) && Boolean(config.botToken && config.chatId && config.message)

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error'

// Cookies are untrusted, and queued input is re-validated as well.
const touchesFromInput = (value: unknown): Touches => {
  const raw =
    value && typeof value === 'object'
      ? (value as Partial<Record<AttributionTouchName, unknown>>)
      : {}

  return {
    first_touch: sanitizeTouch(raw.first_touch),
    last_touch: sanitizeTouch(raw.last_touch),
  }
}

const buildTelegramMessage = (
  config: TelegramConfig,
  submissionData: TelegramSubmissionItem[],
  formFields: TelegramFormField[],
  touches: Touches,
): string => {
  const values = Object.fromEntries(
    submissionData.map(({ field, value }) => [field, String(value ?? '')]),
  )

  const labels = new Map(
    formFields
      .filter((field) => typeof field.name === 'string')
      .map((field) => [field.name!, field.label || field.name!]),
  )

  const allAnswers = submissionData
    .map(({ field, value }) => `${labels.get(field) || field}: ${String(value ?? '')}`)
    .join('\n')

  // Placeholders look like {{utm.source}}; without any of them a UTM block is appended.
  const utm = config.includeUTM
    ? getTelegramUTMFromTouches(touches, config.utmAttribution ?? 'first_touch')
    : null

  const templateValues = utm ? { ...values, ...utm.values } : values
  const template = config.message ?? ''

  let message = template.replace(
    /\{\{\s*(\*:table|\*|[\w.-]+)\s*\}\}/g,
    (_match, key: string) => {
      if (key === '*' || key === '*:table') return allAnswers
      return templateValues[key] ?? ''
    },
  )

  if (utm?.block && !/\{\{\s*utm\./.test(template)) {
    message = `${message}\n\n${utm.block}`
  }

  return message.slice(0, 4096)
}

/**
 * Sends one message. Never throws. `retryable` is false for errors that a
 * retry cannot fix (wrong token, unknown chat, ...). The bot token is never logged.
 */
const sendTelegramMessage = async (
  config: TelegramConfig,
  text: string,
  timeoutMs: number,
): Promise<SendResult> => {
  try {
    const response = await fetchWithTimeout(
      `https://api.telegram.org/bot${config.botToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.chatId,
          text,
          disable_web_page_preview: true,
        }),
      },
      timeoutMs,
    )

    if (response.ok) return { ok: true }

    const details = (await response.text().catch(() => '')).slice(0, 300)

    return {
      ok: false,
      reason: `Telegram API responded with ${response.status}: ${details}`,
      retryable: response.status === 429 || response.status >= 500,
    }
  } catch (error) {
    return { ok: false, reason: getErrorMessage(error), retryable: true }
  }
}

const getSubmissionFormID = (submission: {
  form?: string | number | { id?: string | number }
}) =>
  typeof submission.form === 'object' && submission.form !== null
    ? submission.form.id
    : submission.form

export const createSendTelegramNotification = (
  options: TelegramPluginOptions = {},
): CollectionAfterChangeHook => {
  const delivery = resolveDeliveryMode(options.delivery)
  const queue = options.queue ?? DEFAULT_QUEUE
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc

    const submission = doc as {
      form?: string | number | { id?: string | number }
      id: string | number
      submissionData?: TelegramSubmissionItem[]
    }

    const formID = getSubmissionFormID(submission)

    if (!formID) return doc

    try {
      const form = await req.payload.findByID({
        collection: 'forms',
        id: formID,
        depth: 1,
        overrideAccess: true,
      })

      const telegramConfigs =
        (form as unknown as { telegram?: TelegramConfig[] }).telegram || []

      if (!telegramConfigs.length) return doc

      const formFields =
        (form as unknown as { fields?: TelegramFormField[] }).fields || []

      // Read once; for queued jobs it is stored in the job input.
      const touches = readAttribution(req.headers.get('cookie'))

      const pending: Promise<void>[] = []

      for (const [index, config] of telegramConfigs.entries()) {
        if (!isConfigured(config)) continue

        if (delivery === 'queue') {
          try {
            await queueTask(
              req,
              TELEGRAM_TASK_SLUG,
              {
                submissionID: submission.id,
                formID,
                notificationID: config.id ?? null,
                notificationIndex: index,
                touches,
              } satisfies TelegramJobInput,
              queue,
            )

            continue
          } catch (error) {
            req.payload.logger.error({
              msg: `Telegram: could not queue the notification (${getErrorMessage(error)}). Sending it directly.`,
            })
          }
        }

        const text = buildTelegramMessage(
          config,
          submission.submissionData || [],
          formFields,
          touches,
        )

        pending.push(
          sendTelegramMessage(config, text, timeoutMs).then((result) => {
            if (!result.ok) {
              req.payload.logger.error({ msg: `Telegram notification failed: ${result.reason}` })
            }
          }),
        )
      }

      // Notifications are independent: wait for them in parallel.
      await Promise.all(pending)
    } catch (error) {
      req.payload.logger.error({
        msg: `Telegram form configuration error: ${getErrorMessage(error)}`,
      })
    }

    return doc
  }
}

/** Default hook (sync delivery). */
export const sendTelegramNotification = createSendTelegramNotification()

/**
 * Payload Jobs task: sends ONE notification (one job per notification row, so a
 * retry never repeats a message that was already delivered). The bot token is not
 * stored in the job: the form is loaded again when the job runs.
 */
export const createTelegramTask = (
  options: TelegramPluginOptions = {},
): TaskConfig<{ input: TelegramJobInput; output: { status: string } }> => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return {
    slug: TELEGRAM_TASK_SLUG,
    label: 'Send Telegram notification',
    inputSchema: [
      { name: 'submissionID', type: 'json', required: true },
      { name: 'formID', type: 'json', required: true },
      { name: 'notificationID', type: 'text' },
      { name: 'notificationIndex', type: 'number' },
      { name: 'touches', type: 'json' },
    ],
    outputSchema: [{ name: 'status', type: 'text' }],
    retries: DEFAULT_RETRIES,
    handler: async ({ input, req }) => {
      const [submission, form] = await Promise.all([
        req.payload
          .findByID({
            collection: 'form-submissions',
            id: input.submissionID,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null),
        req.payload
          .findByID({
            collection: 'forms',
            id: input.formID,
            depth: 0,
            overrideAccess: true,
          })
          .catch(() => null),
      ])

      if (!submission || !form) {
        req.payload.logger.warn({
          msg: `Telegram: submission ${input.submissionID} or its form no longer exists. Skipped.`,
        })

        return { output: { status: 'skipped' } }
      }

      const configs = (form as unknown as { telegram?: TelegramConfig[] }).telegram || []

      const config =
        configs.find((item) => Boolean(input.notificationID) && item.id === input.notificationID) ??
        configs[input.notificationIndex ?? -1]

      if (!config || !isConfigured(config)) {
        req.payload.logger.warn({ msg: 'Telegram: the notification is no longer configured. Skipped.' })

        return { output: { status: 'skipped' } }
      }

      const text = buildTelegramMessage(
        config,
        (submission as unknown as { submissionData?: TelegramSubmissionItem[] }).submissionData || [],
        (form as unknown as { fields?: TelegramFormField[] }).fields || [],
        touchesFromInput(input.touches),
      )

      const result = await sendTelegramMessage(config, text, timeoutMs)

      if (result.ok) return { output: { status: 'sent' } }

      // Throwing makes Payload retry the job; permanent errors are only logged.
      if (result.retryable) throw new Error(result.reason)

      req.payload.logger.error({ msg: `Telegram notification failed permanently: ${result.reason}` })

      return { output: { status: 'failed' } }
    },
  }
}
