import type { Field, FieldHook } from 'payload'

import { isRecord } from './cart.js'
import { l } from './i18n.js'

/**
 * What the buyer added to the delivery, as readable fields: the wanted date and the comment.
 * Used in the delivery group of an order and of a transaction, instead of a JSON field.
 */
export const deliveryDetailFields = (): Field[] => [
  { name: 'date', type: 'text', label: l('Wanted date', 'Желаемая дата') },
  { name: 'comment', type: 'textarea', label: l('Buyer comment', 'Комментарий покупателя') },
]

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined

/**
 * The payment adapters hand the delivery over as `{ methodID, title, amount, details: { date,
 * comment } }`. This turns `details` into the fields `date` and `comment`. A value that is not
 * in that shape (already flat, or empty) is returned as it is.
 */
export const flattenDelivery = (value: unknown): unknown => {
  if (!isRecord(value) || !isRecord(value.details)) return value

  const { details, ...rest } = value
  const date = text(rest.date) ?? text(details.date)
  const comment = text(rest.comment) ?? text(details.comment)

  return { ...rest, ...(date ? { date } : {}), ...(comment ? { comment } : {}) }
}

/** Hooks of a delivery group: what the adapters write as `details` becomes the readable fields. */
export const deliveryGroupHooks: { beforeValidate: FieldHook[] } = {
  beforeValidate: [({ value }) => flattenDelivery(value)],
}
