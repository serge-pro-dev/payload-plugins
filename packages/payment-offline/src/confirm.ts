import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import {
  getDocumentID,
  getRelationshipID,
  isRecord,
  normalizeEmail,
  snapshotItems,
} from '@serge-pro-dev/payload-plugins-shared/cart'
import { contactOf } from '@serge-pro-dev/payload-plugins-shared/contact'
import { paymentOf } from '@serge-pro-dev/payload-plugins-shared/order'

import { isOfflineMethod, NAME } from './methods.js'

/**
 * Step two: creates the order. There is no provider to ask, so the transaction itself is
 * checked: it must be this buyer's, for this cart. The order is then created by the core
 * (`finalizeOrder`), which claims the transaction atomically, closes the cart and takes the
 * goods off the stock; a second call of the same transaction returns the same order.
 *
 * The order is "processing" and "unpaid": the manager marks it paid when the money is taken.
 */
export const confirmOrder =
  (): PaymentAdapter['confirmOrder'] =>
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

      // The browser sends the id as a string; the relationship needs the stored id type.
      const canonicalTransactionID = getDocumentID(transaction.id)

      if (canonicalTransactionID === undefined) throw new Error('Transaction ID is invalid')

      if (transaction.paymentMethod !== NAME) {
        throw new Error('Transaction was not created for payment on delivery')
      }

      const provider = isRecord(transaction.offline) ? transaction.offline : undefined
      const method = provider?.method

      if (!isOfflineMethod(method)) throw new Error('Transaction has no payment method')

      // The cart was resolved by the core endpoint (a guest needs its secret).
      const cartID = getRelationshipID(data.cartID)

      if (!cartID || cartID !== getRelationshipID(transaction.cart)) {
        throw new Error('Canonical cart does not match the transaction cart')
      }

      // Whose transaction is it: the same checks as a paid online order.
      const transactionCustomerID = getRelationshipID(transaction.customer)

      if (req.user) {
        const userID = getRelationshipID(req.user.id)

        if (!userID || userID !== transactionCustomerID) {
          throw new Error('Authenticated customer does not match the transaction customer')
        }
      } else {
        if (transactionCustomerID) {
          throw new Error('Guest transaction belongs to an authenticated customer')
        }

        const email = normalizeEmail(data.customerEmail)

        if (!email || email !== normalizeEmail(transaction.customerEmail)) {
          throw new Error('Guest email does not match the transaction email')
        }
      }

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
          // Nothing is paid yet: cash or the card is taken on delivery.
          ...paymentOf(method, false),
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
      payload.logger.error({ err: error, msg: 'Error confirming order paid on delivery' })

      throw new Error(error instanceof Error ? error.message : 'Unknown error confirming order')
    }
  }
