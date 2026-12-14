import { contactOf } from '@serge-pro-dev/payload-plugins-shared/contact'
import { paymentOf } from '@serge-pro-dev/payload-plugins-shared/order'
import type { PayloadRequest } from 'payload'
import { commitTransaction, initTransaction, killTransaction } from 'payload'

import type { YooKassaPayment } from './api.js'
import { snapshotItems } from './confirm.js'
import { describePaymentMethod } from './paymentMethod.js'
import { validateSettlement } from './settlement.js'
import type { ResolvedConfig } from './types.js'
import { getDocumentID, isRecord, normalizeEmail } from './utils.js'

export type SettleResult = 'settled' | 'skipped'

/**
 * What `applyPayment` did with the transaction:
 * - settled: the order was created now
 * - in_progress: the order is being (or was) created by someone else
 * - cancelled: the payment was canceled, the transaction is cancelled
 * - pending: the buyer has not paid yet
 * - inconsistent: paid, but the transaction cannot get an order (it is not pending any more)
 */
export type ApplyResult = 'cancelled' | 'in_progress' | 'inconsistent' | 'pending' | 'settled'

type SettleArgs = {
  config: ResolvedConfig
  payment: YooKassaPayment
  req: PayloadRequest
  /** The transaction loaded from the database (depth 0). */
  transaction: Record<string, unknown>
  transactionsSlug: string
}

/**
 * Creates the order for a paid transaction without the buyer's browser: this is what the
 * YooKassa notification does, so closing the payment page never loses an order.
 *
 * @payloadcms/plugin-ecommerce does not export its order finalizer (it is handed only to
 * `confirmOrder`), so the same steps are repeated here: claim the pending transaction
 * atomically, create the order, mark the cart purchased, decrement inventory, mark the
 * transaction succeeded. All of it runs in one database transaction. The claim makes this
 * safe against the buyer returning at the same moment: whoever loses the claim does nothing
 * (the return page then simply finds the finished order).
 *
 * The identity of the buyer is taken from the transaction itself, and the payment is the
 * one fetched from YooKassa by id: status, amount, currency and metadata are all checked.
 */
export const settleTransaction = async ({
  config,
  payment,
  req,
  transaction,
  transactionsSlug,
}: SettleArgs): Promise<SettleResult> => {
  const payload = req.payload
  const transactionID = getDocumentID(transaction.id)
  const cartID = getDocumentID(transaction.cart)

  if (transactionID === undefined) throw new Error('Transaction ID is invalid')

  if (cartID === undefined) throw new Error('Transaction has no cart')

  const customerID = getDocumentID(transaction.customer)

  validateSettlement({
    transaction,
    payment,
    canonicalCartID: cartID,
    user: customerID === undefined ? null : { id: customerID },
    customerEmail: transaction.customerEmail,
    decimals: config.decimals,
  })

  const provider = isRecord(transaction.yookassa) ? transaction.yookassa : undefined
  const items = snapshotItems(transaction.items)

  const shouldCommit = await initTransaction(req)

  try {
    const claimed = await payload.db.updateOne({
      collection: transactionsSlug,
      data: { status: 'processing' },
      options: { atomic: true },
      req,
      where: {
        and: [
          { id: { equals: transactionID } },
          { status: { equals: 'pending' } },
          { order: { exists: false } },
        ],
      },
    } as never)

    // Someone else (the buyer's return page) is finishing or has finished this order.
    if (!claimed) {
      if (shouldCommit) await commitTransaction(req)

      return 'skipped'
    }

    const referenced = await payload.find({
      collection: config.ordersSlug as never,
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: { transactions: { equals: transactionID } } as never,
    })

    if (referenced.totalDocs !== 0) throw new Error('An order already references the transaction')

    const order = await payload.create({
      collection: config.ordersSlug as never,
      data: {
        amount: transaction.amount,
        currency: transaction.currency,
        ...(customerID === undefined
          ? { customerEmail: normalizeEmail(transaction.customerEmail) }
          : { customer: customerID }),
        ...contactOf(transaction),
        items,
        ...(isRecord(provider?.shippingAddress) ? { shippingAddress: provider.shippingAddress } : {}),
        ...(isRecord(provider?.delivery) ? { delivery: provider.delivery } : {}),
        // validateSettlement above confirmed the payment: the order is already paid.
        ...paymentOf('yookassa', true),
        status: 'processing',
        transactions: [transactionID],
      } as never,
      overrideAccess: true,
      req,
    })

    const orderID = getDocumentID(order)

    if (orderID === undefined) throw new Error('Order ID is invalid')

    await payload.update({
      collection: config.cartsSlug as never,
      id: cartID,
      data: { purchasedAt: new Date().toISOString() } as never,
      overrideAccess: true,
      req,
    })

    for (const item of items) {
      const hasVariant = item.variant !== undefined
      const updated = await payload.db.updateOne({
        collection: hasVariant ? config.variantsSlug : config.productsSlug,
        data: { inventory: { $inc: -(item.quantity as number) } },
        id: (hasVariant ? item.variant : item.product) as number | string,
        req,
      } as never)

      if (!updated) throw new Error('Inventory item could not be updated')
    }

    await payload.update({
      collection: transactionsSlug as never,
      id: transactionID,
      data: { order: orderID, status: 'succeeded' } as never,
      overrideAccess: true,
      req,
    })

    if (shouldCommit) await commitTransaction(req)

    return 'settled'
  } catch (error) {
    if (shouldCommit) await killTransaction(req)

    throw error
  }
}

type ApplyArgs = SettleArgs

/**
 * Brings a transaction in line with the payment as YooKassa reports it: records the status
 * and the reason of a cancellation, cancels the transaction of a canceled payment and
 * creates the order of a paid one. The one place used by the webhook, the status endpoint
 * and the reconcile job, so all of them behave the same and are safe to run together.
 */
export const applyPayment = async ({
  config,
  payment,
  req,
  transaction,
  transactionsSlug,
}: ApplyArgs): Promise<ApplyResult> => {
  const payload = req.payload
  const provider = isRecord(transaction.yookassa) ? transaction.yookassa : {}
  const cancellationDetails = payment.cancellation_details
  const cancel = payment.status === 'canceled' && transaction.status === 'pending'

  const paidWith = describePaymentMethod(payment.payment_method)

  const statusChanged = provider.status !== payment.status
  const reasonMissing = payment.status === 'canceled' && !isRecord(provider.cancellation)
  const methodChanged = Boolean(paidWith) && provider.paidWith !== paidWith

  if (statusChanged || reasonMissing || methodChanged || cancel) {
    await payload.update({
      collection: transactionsSlug as never,
      id: transaction.id as number | string,
      data: {
        yookassa: {
          ...provider,
          status: payment.status,
          ...(paidWith ? { paidWith } : {}),
          ...(cancellationDetails
            ? {
                cancellation: {
                  party: cancellationDetails.party,
                  reason: cancellationDetails.reason,
                },
              }
            : {}),
        },
        ...(cancel ? { status: 'cancelled' } : {}),
      } as never,
      overrideAccess: true,
    })
  }

  if (payment.status === 'succeeded' && payment.paid && !transaction.order) {
    if (transaction.status === 'pending') {
      const result = await settleTransaction({ config, payment, req, transaction, transactionsSlug })

      return result === 'settled' ? 'settled' : 'in_progress'
    }

    if (transaction.status === 'processing') return 'in_progress'

    payload.logger.warn(
      `YooKassa payment ${payment.id} succeeded but transaction ${String(transaction.id)} is ${String(transaction.status)}, no order was created.`,
    )

    return 'inconsistent'
  }

  if (payment.status === 'canceled') return 'cancelled'

  return 'pending'
}
