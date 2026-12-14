import { SETTINGS_SLUG } from '@serge-pro-dev/payload-plugins-shared/settings'
import type { Endpoint, PayloadRequest } from 'payload'

import { availableOptions, deliveryDetails, hasDeliveryMethods } from './quote.js'

type RuntimeArgs = {
  /** Slug of the settings global with the methods. Default "settings". */
  slug?: string
  /** Decimal places of the shop currency. Default 2. */
  decimals?: number
}

/** What a payment adapter needs: the chosen method with its price in minor units. */
export type DeliveryQuote = {
  methodID: string
  title: string
  amount: number
  details?: Record<string, unknown>
}

const readMethods = async (req: PayloadRequest, slug: string): Promise<unknown> => {
  const settings = (await req.payload.findGlobal({
    slug: slug as never,
    depth: 0,
    overrideAccess: true,
    req,
  })) as unknown as { methods?: unknown }

  return settings?.methods
}

/**
 * POST /api/delivery/options  { subtotal, country? }
 *
 * Methods available for the address, priced for the cost of the goods (minor units).
 * Only for showing the choice: the price is calculated again on the server when the
 * payment starts, so a forged `subtotal` changes nothing.
 */
export const deliveryOptionsEndpoint = ({
  decimals = 2,
  slug = SETTINGS_SLUG,
}: RuntimeArgs = {}): Endpoint => ({
  path: '/delivery/options',
  method: 'post',
  handler: async (req) => {
    let body: unknown

    try {
      body = req.json ? await req.json() : undefined
    } catch {
      return Response.json({ message: 'Invalid request' }, { status: 400 })
    }

    const { country, subtotal } = (body ?? {}) as { country?: unknown; subtotal?: unknown }

    if (typeof subtotal !== 'number' || !Number.isFinite(subtotal) || subtotal < 0) {
      return Response.json({ message: 'Invalid subtotal' }, { status: 400 })
    }

    try {
      const methods = await readMethods(req, slug)

      return Response.json({
        configured: hasDeliveryMethods(methods),
        options: availableOptions({
          country: typeof country === 'string' ? country : undefined,
          decimals,
          methods,
          subtotal,
        }),
      })
    } catch (error) {
      req.payload.logger.error({ err: error, msg: 'Error reading delivery settings' })

      return Response.json({ message: 'Delivery options are unavailable' }, { status: 500 })
    }
  },
})

/**
 * For a payment adapter (`delivery` option of `yookassaAdapter`). Returns `null` when no
 * delivery is set up, otherwise the price of the method the buyer sent as `deliveryMethod`.
 * Throws when the method is missing or does not serve the country, so a payment is never
 * started with a wrong amount.
 */
export const deliveryResolver =
  ({ decimals = 2, slug = SETTINGS_SLUG }: RuntimeArgs = {}) =>
  async ({
    req,
    shippingAddress,
    subtotal,
  }: {
    req: PayloadRequest
    currency?: string
    subtotal: number
    shippingAddress?: Record<string, unknown>
  }): Promise<DeliveryQuote | null> => {
    const methods = await readMethods(req, slug)

    if (!hasDeliveryMethods(methods)) return null

    const requested = (req.data as Record<string, unknown> | undefined)?.deliveryMethod

    const country = typeof shippingAddress?.country === 'string' ? shippingAddress.country : undefined

    const option = availableOptions({ country, decimals, methods, subtotal }).find(
      (item) => item.id === requested,
    )

    if (!option) throw new Error('The chosen delivery method is not available')

    // The wanted date and the comment of the buyer (`deliveryDate`, `deliveryComment`).
    const details = deliveryDetails(option, req.data)

    return {
      methodID: option.id,
      title: option.title,
      amount: option.amount,
      ...(details ? { details } : {}),
    }
  }
