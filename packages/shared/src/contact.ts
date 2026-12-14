import type { Field } from 'payload'

import { l } from './i18n.js'

/**
 * Contact details of a guest buyer, shared by every payment adapter: the shop adds the fields
 * to the transactions and orders collections once, the adapter saves what the buyer typed.
 *
 *   transactionsCollectionOverride: ({ defaultCollection }) =>
 *     withContactFields(defaultCollection, { readOnly: true })        // the shop
 *   data: { customerPhone: normalizePhone(req.data?.customerPhone) }  // the adapter
 */

/**
 * Phone number in international format (`+79001234567`), or undefined when it does not look
 * like a phone number. The buyer must type the country code: only the Russian national form
 * `8 900 123-45-67` is understood without it.
 */
export const normalizePhone = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined

  const text = value.trim()
  let digits = text.replace(/\D/g, '')

  if (!text.startsWith('+') && digits.length === 11 && digits.startsWith('8')) {
    digits = `7${digits.slice(1)}`
  }

  return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : undefined
}

/** Name as typed by the buyer: trimmed and limited in length; undefined when empty. */
export const normalizeName = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined

  const name = value.trim().replace(/\s+/g, ' ').slice(0, 200)

  return name || undefined
}

export type ContactFieldsOptions = {
  /** Transactions are filled by the system (true); an order may be corrected by a manager. */
  readOnly?: boolean
}

export const contactFields = ({ readOnly = false }: ContactFieldsOptions = {}): Field[] => [
  {
    name: 'customerName',
    type: 'text',
    label: l('Customer name', 'Имя покупателя'),
    admin: { position: 'sidebar', readOnly },
  },
  {
    name: 'customerPhone',
    type: 'text',
    label: l('Customer phone', 'Телефон покупателя'),
    admin: { position: 'sidebar', readOnly },
  },
]

/** For `transactionsCollectionOverride` / `ordersCollectionOverride`: appends the contact fields. */
export const withContactFields = <T extends { fields: Field[] }>(
  collection: T,
  options: ContactFieldsOptions = {},
): T => ({ ...collection, fields: [...collection.fields, ...contactFields(options)] })

/** The contact fields of a saved transaction, ready to copy to the order. */
export const contactOf = (
  document: Record<string, unknown>,
): { customerName?: string; customerPhone?: string } => {
  const { customerName, customerPhone } = document

  return {
    ...(typeof customerName === 'string' && customerName ? { customerName } : {}),
    ...(typeof customerPhone === 'string' && customerPhone ? { customerPhone } : {}),
  }
}
