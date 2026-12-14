import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import {
  isRecord,
  priceCartItems,
  sumItems,
} from '@serge-pro-dev/payload-plugins-shared/cart'
import { normalizeName, normalizePhone } from '@serge-pro-dev/payload-plugins-shared/contact'
import { attributionData } from '@serge-pro-dev/payload-plugins-shared/utm/fields'

import { isOfflineMethod, NAME } from './methods.js'
import type { ResolvedConfig } from './types.js'

/**
 * Step one of paying on delivery: checks the buyer's choice and saves a pending transaction
 * with the amount to pay. The amount is counted on the server, from the database prices
 * and the chosen delivery. Nothing is charged; `confirmOrder` creates the order right after.
 *
 * The browser sends `offlineMethod` ("cod_cash" or "cod_card") with the rest of the data.
 */
export const initiatePayment =
  (config: ResolvedConfig): PaymentAdapter['initiatePayment'] =>
  async ({ data, req, transactionsSlug }) => {
    const payload = req.payload
    const { cart, customerEmail, billingAddress, shippingAddress } = data
    const currency = String(data.currency ?? '').toUpperCase()

    if (!customerEmail || typeof customerEmail !== 'string') {
      throw new Error('A valid customer email is required to make a purchase.')
    }

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      throw new Error('Cart is empty or not provided.')
    }

    // The core endpoint passes the whole request body on in `req.data`.
    const body = isRecord(req.data) ? req.data : {}
    const method = body.offlineMethod

    // A hidden field of the quick-order window: a person never fills it, a robot often does.
    if (typeof body.website === 'string' && body.website.trim() !== '') {
      throw new Error('The request was rejected.')
    }

    if (!isOfflineMethod(method)) throw new Error('Choose how you will pay on delivery.')

    const shipping = isRecord(shippingAddress) ? shippingAddress : undefined
    const country = typeof shipping?.country === 'string' ? shipping.country : undefined

    if (!(await config.allowed({ req, method, country }))) {
      throw new Error('This payment method is not available.')
    }

    const customerPhone = normalizePhone(body.customerPhone)
    const customerName = normalizeName(body.customerName)

    if (config.requirePhone && !customerPhone) {
      throw new Error('A valid phone number is required to make a purchase.')
    }

    const lines = await priceCartItems({
      req,
      items: cart.items,
      currency,
      productsSlug: config.productsSlug,
      variantsSlug: config.variantsSlug,
    })
    // The core checks the stock only of products without variants, so it is checked here. It is
    // answered, not thrown: the core turns a thrown error into a plain "500", and the buyer must
    // be told that the goods ran out. `cause.code` is the one the core uses for its own check.
    const shortages = lines
      .filter((line) => typeof line.inventory === 'number' && line.inventory < line.quantity)
      .map((line) => line.title)

    if (shortages.length > 0) {
      return { message: 'Not enough stock', cause: { code: 'OutOfStock', codes: shortages } }
    }

    const total = sumItems(lines)

    if (typeof cart.subtotal === 'number' && cart.subtotal !== total) {
      throw new Error('Cart total is out of date. Refresh the cart and try again.')
    }

    // Delivery is priced on the server from the buyer's choice and the database prices. A quick
    // order may be made without a delivery choice: the manager agrees on it by phone.
    const withDelivery = method !== 'one_click' || typeof body.deliveryMethod === 'string'
    const delivery =
      config.delivery && withDelivery
        ? await config.delivery({ req, currency, subtotal: total, shippingAddress: shipping })
        : null

    // The comment of the buyer is kept even when there is no delivery to attach it to.
    const comment =
      typeof body.deliveryComment === 'string' ? body.deliveryComment.trim().slice(0, 500) : ''

    if (delivery && (!Number.isSafeInteger(delivery.amount) || delivery.amount < 0)) {
      throw new Error('Delivery cost is invalid')
    }

    const transaction = await payload.create({
      collection: transactionsSlug as never,
      data: {
        ...(req.user ? { customer: req.user.id } : { customerEmail }),
        ...(customerName ? { customerName } : {}),
        ...(customerPhone ? { customerPhone } : {}),
        amount: total + (delivery?.amount ?? 0),
        billingAddress,
        cart: cart.id,
        currency,
        items: lines.map((line) => ({
          product: line.product,
          quantity: line.quantity,
          ...(line.variant === undefined ? {} : { variant: line.variant }),
        })),
        paymentMethod: NAME,
        status: 'pending',
        // Shown in the "Traffic source" tab, if the shop added it (withAttributionTab).
        // Empty when the visitor has no attribution cookies.
        utm: attributionData(req.headers?.get('cookie')),
        // The readable address is on the order; this copy is what the order is created from.
        offline: {
          method,
          ...(shipping ? { shippingAddress: shipping } : {}),
          ...(delivery
            ? {
                delivery: {
                  methodID: delivery.methodID,
                  title: delivery.title,
                  amount: delivery.amount,
                  ...(delivery.details ? { details: delivery.details } : {}),
                },
              }
            : comment
              ? { delivery: { details: { comment } } }
              : {}),
        },
      } as never,
      overrideAccess: true,
      req,
    })

    return {
      message: 'Payment initiated successfully',
      transactionID: String((transaction as { id: number | string }).id),
    }
  }
