import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import { contactOf } from '@serge-pro-dev/payload-plugins-shared/contact'
import { paymentOf } from '@serge-pro-dev/payload-plugins-shared/order'

import { PaymentNotCompletedError, validateSettlement } from './settlement.js'
import type { ResolvedConfig } from './types.js'
import { getDocumentID, isRecord, normalizeEmail } from './utils.js'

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

export const confirmOrder =
  (config: ResolvedConfig): PaymentAdapter['confirmOrder'] =>
  async ({ data, finalizeOrder, req, transactionsSlug = 'transactions' }) => {
    const payload = req.payload
    const transactionID = getDocumentID(data.transactionID)

    if (transactionID === undefined) throw new Error('Transaction ID is required')

    if (typeof finalizeOrder !== 'function') throw new Error('Core order finalizer is required')

    try {
      const transaction = (await payload.findByID({
        collection: transactionsSlug as never,
        id: transactionID,
        depth: 0,
        overrideAccess: true,
        req,
      })) as unknown as Record<string, unknown>

      // The browser sends the id as a string; the relationship needs the stored id type (number in Postgres).
      const canonicalTransactionID = getDocumentID(transaction.id)

      if (canonicalTransactionID === undefined) throw new Error('Transaction ID is invalid')

      const provider = isRecord(transaction.yookassa) ? transaction.yookassa : undefined
      const paymentID = provider?.paymentID

      if (typeof paymentID !== 'string' || !paymentID) {
        throw new Error('Transaction has no YooKassa payment')
      }

      // The source of truth is the provider, not the browser.
      const payment = await config.client.getPayment(paymentID)

      validateSettlement({
        transaction,
        payment,
        canonicalCartID: data.cartID,
        user: req.user,
        customerEmail: data.customerEmail,
        decimals: config.decimals,
      })

      const purchaser = req.user
        ? { customer: req.user.id }
        : { customerEmail: normalizeEmail(data.customerEmail) }

      const order = await finalizeOrder({
        orderData: {
          amount: transaction.amount,
          currency: transaction.currency,
          ...purchaser,
          ...contactOf(transaction),
          items: snapshotItems(transaction.items),
          ...(isRecord(provider?.shippingAddress) ? { shippingAddress: provider.shippingAddress } : {}),
          ...(isRecord(provider?.delivery) ? { delivery: provider.delivery } : {}),
          // The payment is checked above: the order is already paid.
          ...paymentOf('yookassa', true),
          status: 'processing',
        },
        transactionID: canonicalTransactionID,
      })

      return {
        message: 'Order confirmed successfully',
        orderID: order.id as number | string,
        transactionID: canonicalTransactionID,
        ...(typeof order.accessToken === 'string' ? { accessToken: order.accessToken } : {}),
      }
    } catch (error) {
      if (error instanceof PaymentNotCompletedError) {
        // Normal when the buyer comes back before the payment is final: the client retries.
        payload.logger.info(`YooKassa payment not completed yet (${error.status})`)
      } else {
        payload.logger.error({ err: error, msg: 'Error confirming order with YooKassa' })
      }

      throw new Error(error instanceof Error ? error.message : 'Unknown error confirming order')
    }
  }
