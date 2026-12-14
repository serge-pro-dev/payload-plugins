import type { SettingsAccess } from '@serge-pro-dev/payload-plugins-shared/access'
import type { DeliveryMode } from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { AttributionTouch } from '@serge-pro-dev/payload-plugins-shared/utm'

export type TelegramConfig = {
  id?: string | null
  /** Off = paused. Missing (rows saved before the switch existed) counts as on. */
  enabled?: boolean | null
  botToken?: string
  chatId?: string
  message?: string
  includeUTM?: boolean
}

export type TelegramSubmissionItem = {
  field: string
  value: unknown
}

export type TelegramFormField = {
  name?: string
  label?: string
}

/** How the messages are sent. What the sending code needs. */
export type TelegramDeliveryOptions = {
  /** "sync" (default) calls Telegram during the request, "queue" uses Payload Jobs. */
  delivery?: DeliveryMode
  /** Payload Jobs queue name. Defaults to "default". */
  queue?: string
  /** Timeout of every Telegram request in ms. Defaults to 8000. */
  timeoutMs?: number
}

export type TelegramPluginOptions = TelegramDeliveryOptions & {
  /**
   * Who may read and change the bot tokens. "Is logged in" is not enough: in a shop the buyers
   * are users too. Pass the access functions of your project, for example its `isAdmin`.
   */
  access: SettingsAccess
  /**
   * Slug of the orders collection of the ecommerce plugin: a message about every new order
   * is sent to the chat set in the tab "Telegram: orders" of the settings. Defaults to "orders";
   * `false` turns the order messages off. The ecommerce plugin must be registered before this one.
   */
  ordersSlug?: false | string
  /**
   * Slug of the settings global where the tab "Telegram: orders" is added (it is created when
   * no one has made it yet). Defaults to "settings", shared with the other plugins.
   */
  settingsSlug?: string
  /** Admin menu group of the settings global, when this plugin creates it. Default "Ecommerce". */
  settingsGroup?: string | Record<string, string>
}

export type TelegramJobInput = {
  submissionID: string | number
  formID: string | number
  /** Id of the notification row in the form; the index is the fallback. */
  notificationID?: string | null
  notificationIndex?: number
  /** Attribution read from the visitor's cookie when the form was submitted. */
  touch: AttributionTouch | null
}
