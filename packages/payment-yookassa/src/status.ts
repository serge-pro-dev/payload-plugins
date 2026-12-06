import type { Endpoint } from 'payload'

import { applyPayment } from './finalize.js'
import type { ResolvedConfig } from './types.js'
import { getRelationshipID, isRecord, normalizeEmail } from './utils.js'

type Cancellation = { party?: string; reason?: string }

const toCancellation = (value: unknown): Cancellation | undefined =>
  isRecord(value)
    ? {
        ...(typeof value.party === 'string' ? { party: value.party } : {}),
        ...(typeof value.reason === 'string' ? { reason: value.reason } : {}),
      }
    : undefined

/**
 * GET /api/payments/yookassa/status?transaction=<id>&email=<guest email>
 *
 * For the page the buyer returns to: `succeeded`, `canceled` (with the reason) or `pending`.
 * It lets the page stop waiting at once when the payment failed, and say why. The ecommerce
 * confirm-order endpoint cannot do that: it answers any failure with a generic error.
 *
 * Only the buyer gets an answer: a logged-in buyer must own the transaction, a guest must send
 * the email of the order. Anything else is `not_found`, the same as a missing transaction.
 */
export const statusEndpoint = (
  config: ResolvedConfig,
  transactionsSlug = 'transactions',
): Endpoint => ({
  path: '/status',
  method: 'get',
  handler: async (req) => {
    const payload = req.payload
    const params = req.searchParams ?? new URL(req.url ?? 'http://localhost').searchParams
    const transactionID = params.get('transaction')
    const email = normalizeEmail(params.get('email'))

    const notFound = () => Response.json({ status: 'not_found' }, { status: 404 })

    if (!transactionID) return notFound()

    try {
      const transaction = (await payload.findByID({
        collection: transactionsSlug as never,
        id: transactionID,
        depth: 0,
        disableErrors: true,
        overrideAccess: true,
      })) as unknown as Record<string, unknown> | null

      if (!transaction || transaction.paymentMethod !== 'yookassa') return notFound()

      const customerID = getRelationshipID(transaction.customer)

      const isBuyer = req.user
        ? customerID !== undefined && customerID === getRelationshipID(req.user.id)
        : customerID === undefined && email !== undefined && email === normalizeEmail(transaction.customerEmail)

      if (!isBuyer) return notFound()

      const provider = isRecord(transaction.yookassa) ? transaction.yookassa : {}

      if (transaction.order || transaction.status === 'succeeded') {
        return Response.json({ status: 'succeeded' })
      }

      if (transaction.status === 'cancelled') {
        return Response.json({ status: 'canceled', cancellation: toCancellation(provider.cancellation) })
      }

      const paymentID = provider.paymentID

      if (typeof paymentID !== 'string' || !paymentID) return notFound()

      // Ask YooKassa: the notification may not have arrived yet.
      const payment = await config.client.getPayment(paymentID)

      await applyPayment({ config, payment, req, transaction, transactionsSlug })

      if (payment.status === 'canceled') {
        return Response.json({
          status: 'canceled',
          cancellation: toCancellation(payment.cancellation_details),
        })
      }

      return Response.json({
        status: payment.status === 'succeeded' && payment.paid ? 'succeeded' : 'pending',
      })
    } catch (error) {
      payload.logger.error({ err: error, msg: 'Error checking the YooKassa payment status' })

      return Response.json({ status: 'unknown' }, { status: 500 })
    }
  },
})
