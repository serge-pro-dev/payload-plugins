import type { Endpoint } from 'payload'

import { applyPayment } from './finalize.js'
import type { ResolvedConfig } from './types.js'
import { isRecord } from './utils.js'

/**
 * POST /api/payments/yookassa/webhooks
 *
 * Set this address in the YooKassa dashboard (Integration -> HTTP notifications) for
 * payment.succeeded and payment.canceled. YooKassa does not sign notifications, so the body
 * is never trusted: the payment is fetched again by id.
 *
 * The webhook records the status and, once the payment has succeeded, creates the order
 * itself (see applyPayment), so the buyer closing the payment page loses nothing. If the
 * buyer's return page gets there first, the atomic claim makes this a no-op, and the reverse
 * is handled by the ecommerce confirm-order endpoint. A missed notification is caught by the
 * reconcile job.
 */
export const webhooksEndpoint = (
  config: ResolvedConfig,
  transactionsSlug = 'transactions',
): Endpoint => ({
  path: '/webhooks',
  method: 'post',
  handler: async (req) => {
    const payload = req.payload

    let body: unknown

    try {
      body = req.json ? await req.json() : undefined
    } catch {
      return Response.json({ received: false }, { status: 400 })
    }

    const paymentID = isRecord(body) && isRecord(body.object) ? body.object.id : undefined

    if (!isRecord(body) || body.type !== 'notification' || typeof paymentID !== 'string') {
      return Response.json({ received: false }, { status: 400 })
    }

    try {
      const payment = await config.client.getPayment(paymentID)

      const found = await payload.find({
        collection: transactionsSlug as never,
        depth: 0,
        limit: 1,
        pagination: false,
        overrideAccess: true,
        where: { 'yookassa.paymentID': { equals: payment.id } } as never,
      })

      const transaction = found.docs[0] as unknown as Record<string, unknown> | undefined

      // Not ours (another shop on the same account, or a deleted test transaction).
      if (!transaction) return Response.json({ received: true })

      const result = await applyPayment({ config, payment, req, transaction, transactionsSlug })

      payload.logger.info(`YooKassa payment ${payment.id}: ${result}`)

      return Response.json({ received: true })
    } catch (error) {
      payload.logger.error({ err: error, msg: 'Error handling YooKassa notification' })

      // A non-200 answer makes YooKassa retry the notification later.
      return Response.json({ received: false }, { status: 500 })
    }
  },
})
