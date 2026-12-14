import {
  DEFAULT_QUEUE,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_MS,
  queueTask,
  resolveDeliveryMode,
} from '@serge-pro-dev/payload-plugins-shared/delivery'
import { enabledField, isEnabled } from '@serge-pro-dev/payload-plugins-shared/enabled'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import {
  formatMoney,
  type OrderSummary,
  paymentMethodLabel,
  paymentStatusLabel,
  populateOrder,
  summarizeOrder,
} from '@serge-pro-dev/payload-plugins-shared/order-summary'
import {
  readSettingsTab,
  SETTINGS_SLUG,
  type SettingsTab,
} from '@serge-pro-dev/payload-plugins-shared/settings'
import type {
  CollectionAfterChangeHook,
  FieldAccess,
  PayloadRequest,
  TaskConfig,
} from 'payload'

import { getErrorMessage, sendTelegramMessage } from './sendTelegram.js'
import type { TelegramConfig, TelegramDeliveryOptions } from './types.js'
import { getTelegramUTMFromTouch } from './utm.js'

/** The tab "Telegram: orders" of the settings keeps its data under this name: `settings.telegram`. */
export const TELEGRAM_TAB = 'telegram'

export const TELEGRAM_ORDER_TASK_SLUG = 'sendTelegramOrderNotification'

export const DEFAULT_ORDER_MESSAGE = `🛒 Новый заказ №{{order.number}}
{{source}}

Сумма: {{order.amount}}
Оплата: {{paymentMethod}} ({{paymentStatus}})

Покупатель: {{customerName}}
Телефон: {{customerPhone}}
E-mail: {{customerEmail}}

Товары:
{{items}}

Доставка: {{delivery}}
Адрес: {{address}}
Желаемая дата: {{deliveryDate}}
Комментарий: {{comment}}

{{adminUrl}}`

const PLACEHOLDER = /\{\{\s*([\w.-]+)\s*\}\}/g

const MAX_MESSAGE_LENGTH = 4096

/** 2026-12-12 -> 12.12.2026. Anything else is kept as it is. */
const formatDate = (value: string | undefined): string =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split('-').reverse().join('.') : (value ?? '')

/** The values a message template can use. A value that is empty removes its line. */
const orderValues = (summary: OrderSummary, adminUrl?: string): Record<string, string> => {
  const money = (amount: number) => formatMoney(amount, summary.currency)
  const delivery = summary.delivery

  const items = summary.items
    .map((item) => {
      const total =
        item.unitAmount === undefined ? '' : ` — ${money(item.unitAmount * item.quantity)}`

      return `• ${item.title} × ${item.quantity}${total}`
    })
    .join('\n')

  const deliveryText = delivery?.title
    ? `${delivery.title}${
        delivery.amount === undefined
          ? ''
          : delivery.amount === 0
            ? ' (бесплатно)'
            : ` (${money(delivery.amount)})`
      }`
    : ''

  return {
    'order.number': String(summary.id),
    'order.amount': money(summary.amount),
    source: summary.quick
      ? '⚡ Быстрый заказ: позвоните покупателю, оплату согласует менеджер'
      : '',
    customerName: summary.customerName ?? '',
    customerPhone: summary.customerPhone ?? '',
    customerEmail: summary.customerEmail ?? '',
    items,
    delivery: deliveryText,
    deliveryDate: formatDate(delivery?.date),
    comment: delivery?.comment ?? '',
    address: summary.address ?? '',
    paymentMethod: paymentMethodLabel(summary.paymentMethod) ?? '',
    paymentStatus: paymentStatusLabel(summary.paymentStatus) ?? '',
    adminUrl: adminUrl ?? '',
    ...getTelegramUTMFromTouch(summary.touch).values,
  }
}

/**
 * Fills the template with the data of the order. A line whose values are all empty is left
 * out, so "Адрес: " does not appear when the buyer gave no address.
 */
export const buildOrderMessage = (
  template: string,
  summary: OrderSummary,
  options: { adminUrl?: string } = {},
): string => {
  const values = orderValues(summary, options.adminUrl)

  const lines = template.split('\n').flatMap((line) => {
    const names = [...line.matchAll(PLACEHOLDER)].map((match) => match[1] as string)

    if (names.length > 0 && names.every((name) => !values[name])) return []

    return [line.replace(PLACEHOLDER, (_match, name: string) => values[name] ?? '').trimEnd()]
  })

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_MESSAGE_LENGTH)
}

/**
 * The tab "Telegram: orders" of the settings: one bot and one chat for every new order, and the
 * text of the message. The bot token and the chat can be read and changed only by the people the
 * project allows (`access`), whatever the access of the settings global itself is.
 */
export const telegramOrdersTab = (access: {
  read: FieldAccess
  update: FieldAccess
}): SettingsTab => ({
  name: TELEGRAM_TAB,
  label: l('Telegram: orders', 'Telegram: заказы'),
  fields: [
    enabledField({
      name: 'enabled',
      description: l(
        'Send a Telegram message about every new order. Turn off to pause it.',
        'Отправлять сообщение в Telegram о каждом новом заказе. Выключите, чтобы приостановить.',
      ),
    }),
    {
      type: 'row',
      fields: [
        {
          name: 'botToken',
          type: 'text',
          label: l('Telegram Bot Token', 'Токен Telegram-бота'),
          access,
          admin: { width: '50%' },
        },
        {
          name: 'chatId',
          type: 'text',
          label: l('Telegram Chat ID', 'ID чата Telegram'),
          access,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'message',
      type: 'textarea',
      label: l('Message', 'Сообщение'),
      defaultValue: DEFAULT_ORDER_MESSAGE,
      admin: {
        rows: 16,
        description: l(
          'Placeholders: {{order.number}}, {{order.amount}}, {{source}} (a quick order), {{customerName}}, {{customerPhone}}, {{customerEmail}}, {{items}}, {{delivery}}, {{deliveryDate}}, {{comment}}, {{address}}, {{paymentMethod}}, {{paymentStatus}}, {{adminUrl}} and the UTM data {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}. A line with nothing to show is left out.',
          'Плейсхолдеры: {{order.number}}, {{order.amount}}, {{source}} (быстрый заказ), {{customerName}}, {{customerPhone}}, {{customerEmail}}, {{items}}, {{delivery}}, {{deliveryDate}}, {{comment}}, {{address}}, {{paymentMethod}}, {{paymentStatus}}, {{adminUrl}} и UTM-данные {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}. Строка, в которой нечего показать, не выводится.',
        ),
      },
    },
  ],
})

type OrderJobInput = { orderID: string | number }

type DeliverResult =
  | { status: 'skipped' }
  | { status: 'sent' }
  | { status: 'failed'; reason: string; retryable: boolean }

const adminUrlOf = (req: PayloadRequest, ordersSlug: string, id: number | string) => {
  const { routes, serverURL } = req.payload.config

  return serverURL
    ? `${serverURL.replace(/\/+$/, '')}${routes.admin}/collections/${ordersSlug}/${id}`
    : undefined
}

/**
 * Loads the settings and sends one message about an order.
 *
 * **Nothing is read with `req`.** The hook runs inside the transaction that creates the order,
 * and a failed query there breaks the whole transaction: the order would be lost because of a
 * message. So the settings and the products are read on a connection of their own, and the order
 * itself comes from the hook (`order`). Without `order` (a job, after the commit) it is read
 * here. A Telegram error is returned, not thrown: the result tells whether a retry makes sense.
 */
const deliverOrder = async ({
  order,
  orderID,
  ordersSlug,
  req,
  settingsSlug,
  timeoutMs,
}: {
  /** The order from the hook. Absent in a job: the order is read then. */
  order?: Record<string, unknown>
  orderID: number | string
  ordersSlug: string
  req: PayloadRequest
  settingsSlug: string
  timeoutMs: number
}): Promise<DeliverResult> => {
  const { payload } = req

  // Without `req`: on a connection of its own, see above.
  const settings = (await readSettingsTab(payload, TELEGRAM_TAB, {
    slug: settingsSlug,
  })) as TelegramConfig

  if (!isEnabled(settings.enabled) || !settings.botToken || !settings.chatId) {
    return { status: 'skipped' }
  }

  const saved =
    order ??
    ((await payload
      .findByID({ collection: ordersSlug as never, id: orderID, depth: 0, overrideAccess: true })
      .catch(() => null)) as unknown as Record<string, unknown> | null)

  if (!saved) {
    payload.logger.warn({ msg: `Telegram: order ${orderID} no longer exists. Skipped.` })

    return { status: 'skipped' }
  }

  const text = buildOrderMessage(
    settings.message || DEFAULT_ORDER_MESSAGE,
    summarizeOrder(await populateOrder({ payload, order: saved })),
    { adminUrl: adminUrlOf(req, ordersSlug, orderID) },
  )

  const result = await sendTelegramMessage(settings, text, timeoutMs)

  return result.ok ? { status: 'sent' } : { status: 'failed', ...result }
}

/**
 * Hook of the orders collection: a message about every new order. An order is never held back
 * by Telegram: any error is only logged.
 */
export const createSendTelegramOrder = (
  options: TelegramDeliveryOptions,
  ordersSlug: string,
  settingsSlug: string = SETTINGS_SLUG,
): CollectionAfterChangeHook => {
  const delivery = resolveDeliveryMode(options.delivery)
  const queue = options.queue ?? DEFAULT_QUEUE
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc

    const orderID = (doc as { id: number | string }).id

    try {
      if (delivery === 'queue') {
        try {
          await queueTask(req, TELEGRAM_ORDER_TASK_SLUG, { orderID } satisfies OrderJobInput, queue)

          return doc
        } catch (error) {
          req.payload.logger.error({
            msg: `Telegram: could not queue the order message (${getErrorMessage(error)}). Sending it directly.`,
          })
        }
      }

      const result = await deliverOrder({
        order: doc as Record<string, unknown>,
        orderID,
        ordersSlug,
        req,
        settingsSlug,
        timeoutMs,
      })

      if (result.status === 'failed') {
        req.payload.logger.error({ msg: `Telegram order message failed: ${result.reason}` })
      }
    } catch (error) {
      req.payload.logger.error({
        msg: `Telegram order message error: ${getErrorMessage(error)}`,
      })
    }

    return doc
  }
}

/**
 * Payload Jobs task: sends the message about one order. The bot token is not stored in the
 * job: the settings are loaded again when it runs.
 */
export const createTelegramOrderTask = (
  options: TelegramDeliveryOptions,
  ordersSlug: string,
  settingsSlug: string = SETTINGS_SLUG,
): TaskConfig<{ input: OrderJobInput; output: { status: string } }> => {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS

  return {
    slug: TELEGRAM_ORDER_TASK_SLUG,
    label: 'Send Telegram message about an order',
    inputSchema: [{ name: 'orderID', type: 'json', required: true }],
    outputSchema: [{ name: 'status', type: 'text' }],
    retries: DEFAULT_RETRIES,
    handler: async ({ input, req }) => {
      const result = await deliverOrder({
        orderID: input.orderID,
        ordersSlug,
        req,
        settingsSlug,
        timeoutMs,
      })

      if (result.status !== 'failed') return { output: { status: result.status } }

      // Throwing makes Payload retry the job; permanent errors are only logged.
      if (result.retryable) throw new Error(result.reason)

      req.payload.logger.error({ msg: `Telegram order message failed permanently: ${result.reason}` })

      return { output: { status: 'failed' } }
    },
  }
}
