import { parseAmount } from './amount.js'
import type { YooKassaPayment } from './api.js'
import { getRelationshipID, isRecord, normalizeEmail } from './utils.js'

/** The buyer came back but the payment is not paid (yet): pending or canceled. */
export class PaymentNotCompletedError extends Error {
  readonly status: string

  constructor(status: string) {
    super(`Payment is not completed (status: ${status})`)
    this.name = 'PaymentNotCompletedError'
    this.status = status
  }
}

export type SettlementInput = {
  /** The transaction loaded from the database (depth 0). */
  transaction: Record<string, unknown>
  /** The payment fetched from YooKassa by id. Never trust a webhook body or the browser. */
  payment: YooKassaPayment
  /** The cart id resolved by the ecommerce confirm-order endpoint. */
  canonicalCartID: unknown
  user?: { id?: unknown } | null
  customerEmail?: unknown
  decimals?: number
}

/**
 * Checks that the YooKassa payment really settles this transaction for this buyer.
 * Mirrors what the Stripe adapter of the ecommerce plugin verifies. Throws on any mismatch;
 * a payment that is simply not paid yet throws PaymentNotCompletedError, after identity checks.
 */
export const validateSettlement = ({
  transaction,
  payment,
  canonicalCartID,
  user,
  customerEmail,
  decimals = 2,
}: SettlementInput): void => {
  if (transaction.paymentMethod !== 'yookassa') {
    throw new Error('Transaction was not created for YooKassa')
  }

  const provider = isRecord(transaction.yookassa) ? transaction.yookassa : undefined

  if (!provider || typeof provider.paymentID !== 'string' || provider.paymentID !== payment.id) {
    throw new Error('Payment does not match the transaction')
  }

  const transactionID = getRelationshipID(transaction.id)

  if (!transactionID || payment.metadata?.transactionID !== transactionID) {
    throw new Error('Payment metadata does not match the transaction')
  }

  const cartID = getRelationshipID(canonicalCartID)

  if (!cartID || cartID !== getRelationshipID(transaction.cart)) {
    throw new Error('Canonical cart does not match the transaction cart')
  }

  if (cartID !== payment.metadata?.cartID) {
    throw new Error('Canonical cart does not match the payment cart')
  }

  const transactionCustomerID = getRelationshipID(transaction.customer)

  if (user) {
    const userID = getRelationshipID(user.id)

    if (!userID) throw new Error('Authenticated customer ID is missing or invalid')

    if (transactionCustomerID !== userID) {
      throw new Error('Authenticated customer does not match the transaction customer')
    }
  } else {
    if (transactionCustomerID) {
      throw new Error('Guest transaction belongs to an authenticated customer')
    }

    const email = normalizeEmail(customerEmail)

    if (!email || email !== normalizeEmail(transaction.customerEmail)) {
      throw new Error('Guest email does not match the transaction email')
    }
  }

  const paidAmount = parseAmount(payment.amount?.value, decimals)

  if (paidAmount === null || paidAmount !== transaction.amount) {
    throw new Error('Payment amount does not match the transaction amount')
  }

  if (
    typeof payment.amount?.currency !== 'string' ||
    typeof transaction.currency !== 'string' ||
    payment.amount.currency.toUpperCase() !== transaction.currency.toUpperCase()
  ) {
    throw new Error('Payment currency does not match the transaction currency')
  }

  if (payment.status !== 'succeeded' || payment.paid !== true) {
    throw new PaymentNotCompletedError(payment.status)
  }
}
