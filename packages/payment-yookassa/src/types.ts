import type { PaymentAdapterArgs } from '@payloadcms/plugin-ecommerce/types'

import type { YooKassaClient } from './api.js'
import type { PayloadRequest } from 'payload'

import type { ReceiptOptions } from './receipt.js'

/**
 * Decides the receipt options for every payment. See `receiptFromSettings`, which reads
 * them from a global editable in the admin panel.
 */
export type ReceiptResolver = (args: {
  req: PayloadRequest
}) => false | ReceiptOptions | Promise<false | ReceiptOptions>

/** The chosen delivery with its price in minor units. It becomes part of the payment amount. */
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

export type YooKassaAdapterProps = PaymentAdapterArgs & {
  /** Shop id from the YooKassa dashboard (test shops have their own). */
  shopId: string
  /** Secret key of the shop. Keep it in the environment, never in the database or the repo. */
  secretKey: string
  /**
   * Public address of the site, used for the return link after payment,
   * e.g. https://shop.example.com. For local tests use your tunnel address.
   */
  returnBaseUrl: string
  /** Page that confirms the order after the buyer returns. Default "/checkout/confirm-order". */
  returnPath?: string
  /**
   * 54-FZ receipts sent with the payment ("Receipts from YooKassa").
   * Pass `false` (default) when receipts are not connected in your YooKassa shop,
   * fixed options, or `receiptFromSettings()` to edit them in the admin panel.
   */
  receipt?: false | ReceiptOptions | ReceiptResolver
  /**
   * Optional delivery: its cost is added to the payment amount and to the receipt.
   * Pass `deliveryResolver()` from @serge-pro-dev/payload-ecommerce-delivery.
   */
  delivery?: DeliveryResolver
  /**
   * Refuse a payment when the buyer gave no valid phone number (`customerPhone` in the
   * request). Default false. Set it when the shop calls the buyer to confirm the order.
   */
  requirePhone?: boolean
  /** Name of the product/variant select field with the VAT code. Default "vatCode". */
  vatCodeField?: string
  /** Default "products". */
  productsSlug?: string
  /** Default "variants". */
  variantsSlug?: string
  /** Default "orders". The webhook creates orders here. */
  ordersSlug?: string
  /** Default "carts". */
  cartsSlug?: string
  /** The only currency this adapter accepts. Default "RUB". */
  currency?: string
  /** Decimal places of that currency. Default 2. */
  decimals?: number
  /** Timeout of every YooKassa API request, ms. Default 15000. */
  timeoutMs?: number
}

export type ResolvedConfig = {
  client: YooKassaClient
  returnBaseUrl: string
  returnPath: string
  receipt: false | ReceiptOptions | ReceiptResolver
  delivery?: DeliveryResolver
  vatCodeField: string
  requirePhone: boolean
  productsSlug: string
  variantsSlug: string
  ordersSlug: string
  cartsSlug: string
  currency: string
  decimals: number
}
