import type { Payload } from 'payload'

import { getDocumentID, isRecord } from './cart.js'
import { type AttributionTouch, sanitizeTouch } from './utm/index.js'

/**
 * A new order in plain words, for the plugins that tell people about it (Telegram, Bitrix24,
 * later AmoCRM and e-mail). Each of them takes the data from here, so none repeats the work
 * of reading the order.
 *
 *   const order = await payload.findByID({ collection: 'orders', id, depth: 2 })
 *   const summary = summarizeOrder(order)
 *
 * The order must be loaded with `depth: 2`: the titles of the products and the transaction
 * (the traffic source is saved there) are read from the populated documents.
 */

export type OrderSummaryItem = {
  /** The product, with the variant when there is one. */
  title: string
  quantity: number
  /** Price of one unit in the currency of the order, minor units. Absent when not found. */
  unitAmount?: number
}

export type OrderSummary = {
  id: number | string
  /** The whole amount to pay, with the delivery, minor units. */
  amount: number
  currency: string
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  items: OrderSummaryItem[]
  delivery?: {
    title?: string
    /** Minor units, 0 when free. */
    amount?: number
    /** The wanted date, YYYY-MM-DD. */
    date?: string
    /** The comment of the buyer. */
    comment?: string
  }
  /** The delivery address in one line. */
  address?: string
  /** Code of the payment method: yookassa, cod_cash, cod_card, one_click. */
  paymentMethod?: string
  /** unpaid or paid. */
  paymentStatus?: string
  /** Made in the "Buy in 1 click" window: the buyer waits for a call. */
  quick: boolean
  /** Where the buyer came from, saved with the transaction. */
  touch: AttributionTouch | null
}

type PopulateOptions = {
  payload: Payload
  /** The order as the `afterChange` hook gets it: relationships are plain ids. */
  order: Record<string, unknown>
  /** Default "products". */
  productsSlug?: string
  /** Default "variants". */
  variantsSlug?: string
  /** Default "transactions". */
  transactionsSlug?: string
}

/**
 * Fills in the products, the variants and the transactions of an order that has only their ids,
 * so `summarizeOrder` can read it. This is what `depth: 2` does, with one difference that matters
 * in a hook: it reads **without `req`**, on a connection of its own.
 *
 * Inside the transaction that creates the order a failed query breaks the whole transaction, and
 * the order is lost. A message about an order must never do that, so the order itself is taken
 * from the hook (`doc`) and everything else, already saved, is read here, outside the transaction.
 * What cannot be read stays as the id.
 */
export const populateOrder = async ({
  order,
  payload,
  productsSlug = 'products',
  transactionsSlug = 'transactions',
  variantsSlug = 'variants',
}: PopulateOptions): Promise<Record<string, unknown>> => {
  const read = async (collection: string, value: unknown): Promise<Record<string, unknown> | null> => {
    const id = getDocumentID(value)

    if (id === undefined) return null

    try {
      const doc = await payload.findByID({
        collection: collection as never,
        id,
        depth: 0,
        overrideAccess: true,
      })

      return doc as unknown as Record<string, unknown>
    } catch {
      return null
    }
  }

  const items = await Promise.all(
    (Array.isArray(order.items) ? order.items : []).map(async (item: unknown) => {
      if (!isRecord(item)) return item

      const [product, variant] = await Promise.all([
        isRecord(item.product) ? item.product : read(productsSlug, item.product),
        isRecord(item.variant) || !item.variant ? item.variant : read(variantsSlug, item.variant),
      ])

      return { ...item, product: product ?? item.product, variant: variant ?? item.variant }
    }),
  )

  const transactions = await Promise.all(
    (Array.isArray(order.transactions) ? order.transactions : []).map(async (value: unknown) =>
      isRecord(value) ? value : ((await read(transactionsSlug, value)) ?? value),
    ),
  )

  return { ...order, items, transactions }
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined

const priceOf = (
  product: Record<string, unknown> | undefined,
  variant: Record<string, unknown> | undefined,
  field: string,
): number | undefined => {
  const variantPrice = variant?.[field]
  const price = typeof variantPrice === 'number' ? variantPrice : product?.[field]

  return typeof price === 'number' ? price : undefined
}

/** Reads a populated order (depth 2). Throws when it is not an order. */
export const summarizeOrder = (order: unknown): OrderSummary => {
  if (!isRecord(order)) throw new Error('The order is not an object')

  const id = getDocumentID(order.id)

  if (id === undefined) throw new Error('The order has no id')

  const currency = (text(order.currency) ?? '').toUpperCase()
  const priceField = `priceIn${currency}`

  const items: OrderSummaryItem[] = Array.isArray(order.items)
    ? order.items.flatMap((item): OrderSummaryItem[] => {
        if (!isRecord(item)) return []

        const product = isRecord(item.product) ? item.product : undefined
        const variant = isRecord(item.variant) ? item.variant : undefined
        const productTitle = text(product?.title) ?? `Товар ${String(getDocumentID(item.product) ?? '?')}`
        const variantTitle = text(variant?.title)
        const unitAmount = priceOf(product, variant, priceField)

        return [
          {
            title: variantTitle ? `${productTitle} — ${variantTitle}` : productTitle,
            quantity: typeof item.quantity === 'number' ? item.quantity : 1,
            ...(unitAmount === undefined ? {} : { unitAmount }),
          },
        ]
      })
    : []

  // The date and the comment are fields of the delivery group; older orders have them in `details`.
  const group = isRecord(order.delivery) ? order.delivery : undefined
  const details = isRecord(group?.details) ? group.details : undefined
  const delivery = {
    title: text(group?.title),
    amount: typeof group?.amount === 'number' ? group.amount : undefined,
    date: text(group?.date) ?? text(details?.date),
    comment: text(group?.comment) ?? text(details?.comment),
  }

  const shipping = isRecord(order.shippingAddress) ? order.shippingAddress : undefined
  const address = shipping
    ? [shipping.postalCode, shipping.state, shipping.city, shipping.addressLine1, shipping.addressLine2]
        .map(text)
        .filter(Boolean)
        .join(', ')
    : ''

  const transactions = Array.isArray(order.transactions) ? order.transactions : []
  const withUTM = transactions.find((transaction) => isRecord(transaction) && isRecord(transaction.utm))
  const touch = isRecord(withUTM) ? sanitizeTouch(withUTM.utm) : null

  const customer = isRecord(order.customer) ? order.customer : undefined
  const paymentMethod = text(order.paymentMethod)

  return {
    id,
    amount: typeof order.amount === 'number' ? order.amount : 0,
    currency,
    customerName: text(order.customerName),
    customerPhone: text(order.customerPhone),
    customerEmail: text(order.customerEmail) ?? text(customer?.email),
    items,
    ...(Object.values(delivery).some((value) => value !== undefined) ? { delivery } : {}),
    ...(address ? { address } : {}),
    paymentMethod,
    paymentStatus: text(order.paymentStatus),
    quick: paymentMethod === 'one_click',
    touch,
  }
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  yookassa: 'Картой онлайн',
  cod_cash: 'Наличными при получении',
  cod_card: 'Картой при получении',
  one_click: 'Быстрый заказ (оплату согласует менеджер)',
}

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: 'оплачен',
  unpaid: 'не оплачен',
}

/** "Картой онлайн" for "yookassa". An unknown code is shown as it is. */
export const paymentMethodLabel = (code: string | undefined): string | undefined =>
  code ? (PAYMENT_METHOD_LABELS[code] ?? code) : undefined

export const paymentStatusLabel = (code: string | undefined): string | undefined =>
  code ? (PAYMENT_STATUS_LABELS[code] ?? code) : undefined

/** An amount in minor units as people write it: "59 000,00 ₽". */
export const formatMoney = (amount: number, currency: string, decimals = 2): string => {
  const value = amount / 10 ** decimals

  try {
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value)
  } catch {
    // Not a currency code: show the number and the code.
    return `${value.toFixed(decimals)} ${currency}`.trim()
  }
}
