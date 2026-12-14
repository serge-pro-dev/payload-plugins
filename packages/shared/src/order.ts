import type { Field } from 'payload'

import { l } from './i18n.js'

/**
 * The status of an order and the status of its payment are two different things:
 * a cash-on-delivery order is "processing" and "unpaid" until the courier takes the money.
 * The shop adds the fields once, every payment adapter fills them when it creates the order.
 *
 *   ordersCollectionOverride: ({ defaultCollection }) =>
 *     withOrderStatuses(defaultCollection)                  // the shop
 *   data: { ...paymentOf('yookassa', true) }                // the adapter
 */

export const PAYMENT_STATUSES = ['unpaid', 'paid'] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** Added to the order statuses of the ecommerce plugin, right after "processing". */
const EXTRA_ORDER_STATUSES = [
  { value: 'awaiting_address', label: l('Awaiting address', 'Ждёт уточнения адреса') },
  { value: 'shipped', label: l('Handed to delivery', 'Передан в доставку') },
]

type OptionLike = string | { value: string }

const valueOf = (option: OptionLike): string => (typeof option === 'string' ? option : option.value)

const withExtraStatuses = (field: Field): Field => {
  if (field.type !== 'select' || !('name' in field) || field.name !== 'status') return field

  const existing = (field.options ?? []) as OptionLike[]
  const extras = EXTRA_ORDER_STATUSES.filter(
    (extra) => !existing.some((option) => valueOf(option) === extra.value),
  )
  const processing = existing.findIndex((option) => valueOf(option) === 'processing')
  const at = processing === -1 ? existing.length : processing + 1

  return {
    ...field,
    options: [...existing.slice(0, at), ...extras, ...existing.slice(at)],
  } as Field
}

export const orderPaymentFields = (): Field[] => [
  {
    name: 'paymentStatus',
    type: 'select',
    defaultValue: 'unpaid',
    index: true,
    label: l('Payment status', 'Статус оплаты'),
    admin: { position: 'sidebar' },
    options: [
      { value: 'unpaid', label: l('Unpaid', 'Не оплачен') },
      { value: 'paid', label: l('Paid', 'Оплачен') },
    ],
  },
  {
    name: 'paymentMethod',
    type: 'text',
    label: l('Payment method', 'Способ оплаты'),
    // Set by the payment adapter, the manager only reads it.
    admin: { position: 'sidebar', readOnly: true },
  },
]

/**
 * For `ordersCollectionOverride`: adds the statuses "Awaiting address" and "Handed to
 * delivery" to the order status and appends the payment status and the payment method.
 */
export const withOrderStatuses = <T extends { fields: Field[] }>(collection: T): T => ({
  ...collection,
  fields: [...collection.fields.map(withExtraStatuses), ...orderPaymentFields()],
})

/** The payment part of the order data, for a payment adapter. */
export const paymentOf = (
  method: string,
  paid: boolean,
): { paymentMethod: string; paymentStatus: PaymentStatus } => ({
  paymentMethod: method,
  paymentStatus: paid ? 'paid' : 'unpaid',
})
