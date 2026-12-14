import type { PayloadRequest } from 'payload'

/**
 * What every payment adapter needs to turn a cart into a payment: ids of documents, the
 * prices read from the database (never from the browser) and the delivery types.
 */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Raw id of a relationship value (populated document or plain id). Keeps the id type. */
export const getDocumentID = (value: unknown): number | string | undefined => {
  const id = isRecord(value) ? value.id : value

  if (typeof id === 'number' && Number.isFinite(id)) return id

  if (typeof id === 'string' && id.trim()) return id

  return undefined
}

/** Relationship id as a string, for comparisons. */
export const getRelationshipID = (value: unknown): string | undefined => {
  const id = getDocumentID(value)

  return id === undefined ? undefined : String(id)
}

export const normalizeEmail = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined

  const email = value.trim().toLowerCase()

  return email || undefined
}

/** The chosen delivery with its price in minor units. It becomes part of the amount to pay. */
export type DeliveryQuote = {
  methodID: string
  title: string
  amount: number
  details?: Record<string, unknown>
}

/**
 * Prices the delivery for a payment: return `null` when the shop has no delivery, a quote
 * otherwise, and throw when the buyer's choice is invalid. The buyer's data is in `req.data`.
 * See `deliveryResolver` of @serge-pro-dev/payload-ecommerce-delivery.
 */
export type DeliveryResolver = (args: {
  req: PayloadRequest
  currency: string
  /** Cost of the goods, minor units. */
  subtotal: number
  shippingAddress?: Record<string, unknown>
}) => DeliveryQuote | null | Promise<DeliveryQuote | null>

export type PricedItem = {
  product: number | string
  variant?: number | string
  quantity: number
  /** Price of one unit in the currency of the order, minor units. */
  unitAmount: number
  /** Title of the product, with the title of the variant when there is one. */
  title: string
  /** Units in stock (of the variant when there is one). Absent when the shop does not track it. */
  inventory?: number
}

type PriceOptions = {
  req: PayloadRequest
  /** `items` of the cart. */
  items: unknown[]
  currency: string
  productsSlug: string
  variantsSlug: string
}

/**
 * Prices come from the database, not from the browser or the cart snapshot: the amount of
 * a payment is the sum of these lines. Throws when an item or its price is invalid.
 */
export const priceCartItems = async ({
  req,
  items,
  currency,
  productsSlug,
  variantsSlug,
}: PriceOptions): Promise<PricedItem[]> => {
  const priceField = `priceIn${currency.toUpperCase()}`
  const select = { title: true, inventory: true, [priceField]: true }
  const priced: PricedItem[] = []

  for (const item of items) {
    if (!isRecord(item)) throw new Error('Cart item is invalid')

    const productID = getDocumentID(item.product)
    const variantID = item.variant ? getDocumentID(item.variant) : undefined
    const quantity = item.quantity

    if (productID === undefined) throw new Error('Cart item has no product')

    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
      throw new Error('Cart item quantity is invalid')
    }

    const product = (await req.payload.findByID({
      collection: productsSlug as never,
      id: productID,
      depth: 0,
      overrideAccess: true,
      select: select as never,
    })) as unknown as Record<string, unknown>

    const variant =
      variantID === undefined
        ? undefined
        : ((await req.payload.findByID({
            collection: variantsSlug as never,
            id: variantID,
            depth: 0,
            overrideAccess: true,
            select: select as never,
          })) as unknown as Record<string, unknown>)

    // A variant may have its own price; otherwise the price of the product applies.
    const variantPrice = variant?.[priceField]
    const price = typeof variantPrice === 'number' ? variantPrice : product[priceField]

    if (typeof price !== 'number' || !Number.isSafeInteger(price) || price < 1) {
      throw new Error(`Product ${String(productID)} has no price in ${currency.toUpperCase()}`)
    }

    const title =
      typeof product.title === 'string' && product.title ? product.title : `Товар ${String(productID)}`
    const variantTitle = typeof variant?.title === 'string' && variant.title ? variant.title : ''

    const stock = variant ? variant.inventory : product.inventory

    priced.push({
      product: productID,
      ...(variantID === undefined ? {} : { variant: variantID }),
      quantity,
      unitAmount: price,
      title: variantTitle ? `${title} — ${variantTitle}` : title,
      ...(typeof stock === 'number' ? { inventory: stock } : {}),
    })
  }

  return priced
}

/** Cost of the goods, minor units. */
export const sumItems = (items: PricedItem[]): number =>
  items.reduce((sum, item) => sum + item.unitAmount * item.quantity, 0)

/**
 * Items of a transaction as they are saved in the order: product, variant, quantity.
 * Throws when the transaction has none or they are invalid.
 */
export const snapshotItems = (items: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Transaction items are missing')

  return items.map((item) => {
    if (!isRecord(item)) throw new Error('Transaction items are invalid')

    const product = getDocumentID(item.product)
    const variant = item.variant ? getDocumentID(item.variant) : undefined

    if (product === undefined || typeof item.quantity !== 'number') {
      throw new Error('Transaction items are invalid')
    }

    return { product, quantity: item.quantity, ...(variant === undefined ? {} : { variant }) }
  })
}
