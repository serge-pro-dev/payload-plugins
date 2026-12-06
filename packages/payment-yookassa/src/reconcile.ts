import { DEFAULT_QUEUE } from '@serge-pro-dev/payload-plugins-shared/delivery'
import type { TaskConfig } from 'payload'

import { applyPayment } from './finalize.js'
import type { ResolvedConfig } from './types.js'
import { isRecord } from './utils.js'

export const RECONCILE_TASK = 'yookassaReconcile'

export type ReconcileOptions = {
  /** How often the check runs (cron, 5 or 6 fields). Default every 5 minutes. */
  cron?: string
  /** Payload Jobs queue. Default "default". */
  queue?: string
  /** Transactions younger than this are left to the webhook and the return page. Default 10. */
  minAgeMinutes?: number
  /** Most transactions checked in one run. Default 50. */
  limit?: number
  /** Default "transactions". */
  transactionsSlug?: string
}

type ReconcileTask = TaskConfig<{
  input: Record<string, unknown>
  output: { checked: number; settled: number; cancelled: number; failed: number }
}>

/**
 * Safety net for missed notifications. Takes the transactions that are still `pending` after
 * `minAgeMinutes`, asks YooKassa for each payment and brings the transaction in line: creates
 * the order of a paid payment, cancels the transaction of a canceled one. Safe to run together
 * with the webhook and the return page (the order is claimed atomically).
 *
 * A payment the buyer has not paid yet is left alone: YooKassa cancels it by itself after its
 * payment timeout and the transaction is cancelled on the next run.
 */
export const reconcileTask = (config: ResolvedConfig, options: ReconcileOptions = {}): ReconcileTask => {
  const transactionsSlug = options.transactionsSlug ?? 'transactions'
  const minAgeMinutes = options.minAgeMinutes ?? 10
  const limit = options.limit ?? 50

  return {
    slug: RECONCILE_TASK,
    label: 'YooKassa: check unpaid transactions',
    inputSchema: [],
    outputSchema: [
      { name: 'checked', type: 'number' },
      { name: 'settled', type: 'number' },
      { name: 'cancelled', type: 'number' },
      { name: 'failed', type: 'number' },
    ],
    // The next scheduled run is the retry.
    retries: 0,
    schedule: [{ cron: options.cron ?? '*/5 * * * *', queue: options.queue ?? DEFAULT_QUEUE }],
    handler: async ({ req }) => {
      const payload = req.payload
      const olderThan = new Date(Date.now() - minAgeMinutes * 60_000).toISOString()

      const found = await payload.find({
        collection: transactionsSlug as never,
        depth: 0,
        limit,
        pagination: false,
        overrideAccess: true,
        sort: 'createdAt',
        where: {
          and: [
            { paymentMethod: { equals: 'yookassa' } },
            { status: { equals: 'pending' } },
            { createdAt: { less_than: olderThan } },
            { 'yookassa.paymentID': { exists: true } },
          ],
        } as never,
      })

      let settled = 0
      let cancelled = 0
      let failed = 0

      for (const doc of found.docs) {
        const transaction = doc as unknown as Record<string, unknown>
        const provider = isRecord(transaction.yookassa) ? transaction.yookassa : {}
        const paymentID = provider.paymentID

        if (typeof paymentID !== 'string' || !paymentID) continue

        try {
          const payment = await config.client.getPayment(paymentID)
          const result = await applyPayment({ config, payment, req, transaction, transactionsSlug })

          if (result === 'settled') settled += 1

          if (result === 'cancelled') cancelled += 1
        } catch (error) {
          // One broken transaction must not stop the others.
          failed += 1

          payload.logger.error({
            err: error,
            msg: `YooKassa reconcile: transaction ${String(transaction.id)} could not be checked`,
          })
        }
      }

      if (settled > 0) {
        payload.logger.warn(
          `YooKassa reconcile: ${settled} paid order(s) were created that the notification had missed.`,
        )
      }

      return { output: { checked: found.docs.length, settled, cancelled, failed } }
    },
  }
}
