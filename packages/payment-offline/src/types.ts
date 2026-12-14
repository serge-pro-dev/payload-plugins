import type { PaymentAdapterArgs } from '@payloadcms/plugin-ecommerce/types'
import type { DeliveryResolver } from '@serge-pro-dev/payload-plugins-shared/cart'
import type { PayloadRequest } from 'payload'

import type { OfflineMethod } from './methods.js'

/**
 * Tells whether the shop accepts this way of paying now. The browser only suggests the
 * method; the server asks here, so a method turned off in the admin panel cannot be used.
 */
export type MethodGate = (args: {
  req: PayloadRequest
  method: OfflineMethod
  /** Country of the delivery address, when the buyer gave one. */
  country?: string
}) => boolean | Promise<boolean>

export type OfflineAdapterProps = PaymentAdapterArgs & {
  /** Accept only some methods or some buyers. Default: every method is accepted. */
  allowed?: MethodGate
  /**
   * Optional delivery: its cost is added to the amount to pay.
   * Pass `deliveryResolver()` from @serge-pro-dev/payload-ecommerce-delivery.
   */
  delivery?: DeliveryResolver
  /**
   * Refuse an order when the buyer gave no valid phone number (`customerPhone` in the
   * request). Default false. Set it when the shop calls the buyer to confirm the order.
   */
  requirePhone?: boolean
  /** Default "products". */
  productsSlug?: string
  /** Default "variants". */
  variantsSlug?: string
}

export type ResolvedConfig = {
  allowed: MethodGate
  delivery?: DeliveryResolver
  requirePhone: boolean
  productsSlug: string
  variantsSlug: string
}
