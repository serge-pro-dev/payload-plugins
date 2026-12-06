import { formatAmount } from './amount.js'

export type TaxSystemCode = 1 | 2 | 3 | 4 | 5 | 6

export type ReceiptOptions = {
  /**
   * Tax system of the shop (1 general, 2 USN income, 3 USN income-expenses,
   * 4 ENVD, 5 ESN, 6 patent). Send it only when the shop has several tax systems.
   */
  taxSystemCode?: TaxSystemCode
  /** VAT code used when a product has none. 1 = without VAT. Default 1. */
  defaultVatCode?: number
  /** Default "commodity". */
  paymentSubject?: string
  /** Default "full_payment". */
  paymentMode?: string
  /** VAT code of the delivery line. Default: `defaultVatCode`. */
  deliveryVatCode?: number
}

/** One purchased line. `unitAmount` is in minor units. */
export type OrderLine = {
  description: string
  quantity: number
  unitAmount: number
  vatCode?: number
  /** Overrides the subject of payment for this line (the delivery is a "service"). */
  paymentSubject?: string
}

const MAX_DESCRIPTION_LENGTH = 128

export const isVatCode = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 12

export const sumLines = (lines: OrderLine[]): number =>
  lines.reduce((total, line) => total + line.unitAmount * line.quantity, 0)

export const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 1)}…`

type BuildReceiptArgs = {
  lines: OrderLine[]
  currency: string
  decimals?: number
  customerEmail: string
  options: ReceiptOptions
}

/**
 * Builds the `receipt` object of a YooKassa payment. The sum of all lines is the
 * payment amount, so the caller must compute the payment amount from the same lines.
 */
export const buildReceipt = ({
  lines,
  currency,
  decimals = 2,
  customerEmail,
  options,
}: BuildReceiptArgs) => {
  if (lines.length === 0) throw new Error('Receipt needs at least one item')

  if (lines.length > 100) throw new Error('A receipt cannot have more than 100 items')

  const defaultVatCode = options.defaultVatCode ?? 1

  if (!isVatCode(defaultVatCode)) throw new Error('defaultVatCode must be an integer from 1 to 12')

  return {
    customer: { email: customerEmail },
    items: lines.map((line) => {
      if (!Number.isInteger(line.quantity) || line.quantity < 1) {
        throw new Error('Receipt item quantity must be a positive integer')
      }

      if (!Number.isSafeInteger(line.unitAmount) || line.unitAmount < 1) {
        throw new Error('Receipt item price must be a positive amount')
      }

      return {
        description: truncate(line.description, MAX_DESCRIPTION_LENGTH),
        quantity: line.quantity,
        amount: { value: formatAmount(line.unitAmount, decimals), currency },
        vat_code: isVatCode(line.vatCode) ? line.vatCode : defaultVatCode,
        payment_mode: options.paymentMode ?? 'full_payment',
        payment_subject: line.paymentSubject ?? options.paymentSubject ?? 'commodity',
      }
    }),
    ...(options.taxSystemCode ? { tax_system_code: options.taxSystemCode } : {}),
  }
}
