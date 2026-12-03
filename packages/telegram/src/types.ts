import type { DeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { AttributionTouch, AttributionTouchName } from '@serge-pro-dev/payload-plugins-shared/utm'

import type { TelegramUTMMode } from './utm.js'

export type TelegramConfig = {
  id?: string | null
  /** Off = paused. Missing (rows saved before the switch existed) counts as on. */
  enabled?: boolean | null
  botToken?: string
  chatId?: string
  message?: string
  includeUTM?: boolean
  utmAttribution?: TelegramUTMMode
}

export type TelegramSubmissionItem = {
  field: string
  value: unknown
}

export type TelegramFormField = {
  name?: string
  label?: string
}

export type TelegramPluginOptions = {
  /** "sync" (default) calls Telegram during the form request, "queue" uses Payload Jobs. */
  delivery?: DeliveryMode
  /** Payload Jobs queue name. Defaults to "default". */
  queue?: string
  /** Timeout of every Telegram request in ms. Defaults to 8000. */
  timeoutMs?: number
}

export type TelegramJobInput = {
  submissionID: string | number
  formID: string | number
  /** Id of the notification row in the form; the index is the fallback. */
  notificationID?: string | null
  notificationIndex?: number
  /** Attribution read from the visitor's cookies when the form was submitted. */
  touches: Record<AttributionTouchName, AttributionTouch | null>
}
