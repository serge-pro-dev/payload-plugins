import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import { normalizeName, normalizePhone } from '@serge-pro-dev/payload-plugins-shared/contact'
import { attributionData } from '@serge-pro-dev/payload-plugins-shared/utm/fields'

import { formatAmount } from './amount.js'
import { buildReceipt, isVatCode, sumLines, truncate, type OrderLine } from './receipt.js'
import type { ResolvedConfig } from './types.js'
import { buildReturnUrl, getDocumentID, isRecord } from './utils.js'

const toVatCode = (value: unknown): number | undefined => {
  const code = typeof value === 'string' ? Number(value) : value

  return isVatCode(code) ? code : undefined
}

/**
 * Prices come from the database, not from the browser or the cart snapshot:
 * the amount of the payment is the sum of these lines.
 */
const loadLines = async (
  config: ResolvedConfig,
  req: Parameters<PaymentAdapter['initiatePayment']>[0]['req'],
  items: unknown[],
  currency: string,
): Promise<{ lines: OrderLine[]; shortages: string[] }> => {
  const priceField = `priceIn${currency.toUpperCase()}`
  const select = {
    title: true,
    inventory: true,
    [priceField]: true,
    [config.vatCodeField]: true,
  }
  const lines: OrderLine[] = []
  // Titles of the goods that are not in stock in the quantity asked for.
  const shortages: string[] = []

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
      collection: config.productsSlug as never,
      id: productID,
      depth: 0,
      overrideAccess: true,
      select: select as never,
    })) as unknown as Record<string, unknown>

    const variant =
      variantID === undefined
        ? undefined
        : ((await req.payload.findByID({
            collection: config.variantsSlug as never,
            id: variantID,
            depth: 0,
            overrideAccess: true,
            select: select as never,
          })) as unknown as Record<string, unknown>)

    const price = typeof variant?.[priceField] === 'number' ? variant[priceField] : product[priceField]

    if (typeof price !== 'number' || !Number.isSafeInteger(price) || price < 1) {
      throw new Error(`Product ${String(productID)} has no price in ${currency.toUpperCase()}`)
    }

    const title = typeof product.title === 'string' && product.title ? product.title : `Товар ${String(productID)}`
    const variantTitle = typeof variant?.title === 'string' && variant.title ? variant.title : ''

    // The core checks the stock only of products without variants, so it is checked here.
    const stock = variant ? variant.inventory : product.inventory

    if (typeof stock === 'number' && stock < quantity) {
      shortages.push(variantTitle ? `${title} — ${variantTitle}` : title)
    }

    lines.push({
      description: variantTitle ? `${title} — ${variantTitle}` : title,
      quantity,
      unitAmount: price,
      vatCode: toVatCode(variant?.[config.vatCodeField]) ?? toVatCode(product[config.vatCodeField]),
    })
  }

  return { lines, shortages }
}

export const initiatePayment =
  (config: ResolvedConfig): PaymentAdapter['initiatePayment'] =>
  async ({ data, req, transactionsSlug }) => {
    const payload = req.payload
    const { cart, customerEmail, billingAddress, shippingAddress } = data
    const currency = String(data.currency ?? '').toUpperCase()

    if (currency !== config.currency) {
      throw new Error(`YooKassa accepts ${config.currency} only, got ${currency || 'no currency'}`)
    }

    if (!customerEmail || typeof customerEmail !== 'string') {
      throw new Error('A valid customer email is required to make a purchase.')
    }

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      throw new Error('Cart is empty or not provided.')
    }

    // The core endpoint passes the whole request body on in `req.data`.
    const body = isRecord(req.data) ? req.data : {}
    const customerPhone = normalizePhone(body.customerPhone)
    const customerName = normalizeName(body.customerName)

    if (config.requirePhone && !customerPhone) {
      throw new Error('A valid phone number is required to make a purchase.')
    }

    const { lines, shortages } = await loadLines(config, req, cart.items, currency)

    // Answered, not thrown: the core turns a thrown error into a plain "500", and the buyer must
    // be told that the goods ran out. `cause.code` is the one the core uses for its own check.
    if (shortages.length > 0) {
      return { message: 'Not enough stock', cause: { code: 'OutOfStock', codes: shortages } }
    }

    const total = sumLines(lines)

    if (typeof cart.subtotal === 'number' && cart.subtotal !== total) {
      throw new Error('Cart total is out of date. Refresh the cart and try again.')
    }

    const receiptOptions =
      typeof config.receipt === 'function' ? await config.receipt({ req }) : config.receipt

    const shipping = isRecord(shippingAddress) ? shippingAddress : undefined

    // Delivery is priced on the server from the buyer's choice and the database prices.
    const delivery = config.delivery
      ? await config.delivery({ req, currency, subtotal: total, shippingAddress: shipping })
      : null

    if (delivery && (!Number.isSafeInteger(delivery.amount) || delivery.amount < 0)) {
      throw new Error('Delivery cost is invalid')
    }

    const payable = total + (delivery?.amount ?? 0)

    // The receipt must add up to the payment amount, so the delivery is a line of it.
    const receiptLines: OrderLine[] =
      delivery && delivery.amount > 0
        ? [
            ...lines,
            {
              description: truncate(`Доставка: ${delivery.title}`, 128),
              quantity: 1,
              unitAmount: delivery.amount,
              vatCode: receiptOptions ? receiptOptions.deliveryVatCode : undefined,
              paymentSubject: 'service',
            },
          ]
        : lines

    // Attribution cookies exist only when the visitor allowed them.
    const providerData = {
      ...(shippingAddress ? { shippingAddress } : {}),
      ...(delivery
        ? {
            delivery: {
              methodID: delivery.methodID,
              title: delivery.title,
              amount: delivery.amount,
              ...(delivery.details ? { details: delivery.details } : {}),
            },
          }
        : {}),
    }

    const items = cart.items.map((item) => {
      const variantID = item.variant ? getDocumentID(item.variant) : undefined

      return {
        product: getDocumentID(item.product),
        quantity: item.quantity,
        ...(variantID === undefined ? {} : { variant: variantID }),
      }
    })

    const transaction = await payload.create({
      collection: transactionsSlug as never,
      data: {
        ...(req.user ? { customer: req.user.id } : { customerEmail }),
        ...(customerName ? { customerName } : {}),
        ...(customerPhone ? { customerPhone } : {}),
        amount: payable,
        billingAddress,
        cart: cart.id,
        currency,
        items,
        paymentMethod: 'yookassa',
        status: 'pending',
        // Shown in the "Traffic source" tab, if the shop added it (withAttributionTab).
        // Only the touches that exist; empty when the visitor has no attribution cookies.
        utm: attributionData(req.headers?.get('cookie')),
        yookassa: providerData,
      } as never,
      overrideAccess: true,
      req,
    })

    const transactionID = String((transaction as { id: number | string }).id)

    try {
      const returnUrl = buildReturnUrl(config.returnBaseUrl, config.returnPath, {
        transaction: transactionID,
        // Guests are matched by email when the order is confirmed.
        email: req.user ? undefined : customerEmail,
      })

      const payment = await config.client.createPayment(
        {
          amount: { value: formatAmount(payable, config.decimals), currency },
          capture: true,
          confirmation: { type: 'redirect', return_url: returnUrl },
          description: truncate(`Заказ №${transactionID}`, 128),
          metadata: { transactionID, cartID: String(cart.id) },
          ...(receiptOptions
            ? {
                receipt: buildReceipt({
                  lines: receiptLines,
                  currency,
                  decimals: config.decimals,
                  customerEmail,
                  options: receiptOptions,
                }),
              }
            : {}),
        },
        // One key per payment attempt, so a retried request never creates a second payment.
        // Random on purpose: transaction ids repeat when the database is recreated, and
        // YooKassa remembers a key for 24 hours.
        crypto.randomUUID(),
      )

      const confirmationUrl = payment.confirmation?.confirmation_url

      if (!confirmationUrl) throw new Error('YooKassa did not return a confirmation URL')

      await payload.update({
        collection: transactionsSlug as never,
        id: transactionID,
        data: {
          yookassa: {
            paymentID: payment.id,
            status: payment.status,
            ...providerData,
          },
        } as never,
        overrideAccess: true,
        req,
      })

      return {
        message: 'Payment initiated successfully',
        confirmationUrl,
        paymentID: payment.id,
        transactionID,
      }
    } catch (error) {
      payload.logger.error({ err: error, msg: 'Error initiating payment with YooKassa' })

      // No payment exists at the provider: do not leave an orphan transaction behind.
      await payload
        .delete({
          collection: transactionsSlug as never,
          id: transactionID,
          overrideAccess: true,
          req,
        })
        .catch(() => undefined)

      throw new Error(error instanceof Error ? error.message : 'Unknown error initiating payment')
    }
  }
