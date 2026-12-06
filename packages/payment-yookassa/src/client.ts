import type { PaymentAdapterClient, PaymentAdapterClientArgs } from '@payloadcms/plugin-ecommerce/types'

export { cancellationMessage } from './messages.js'
export type { MessageLanguage } from './messages.js'

/** Client side of the adapter, for `<EcommerceProvider paymentMethods={[...]} />`. */
export const yookassaAdapterClient = (props?: PaymentAdapterClientArgs): PaymentAdapterClient => ({
  name: 'yookassa',
  label: props?.label ?? 'ЮKassa',
  initiatePayment: true,
  confirmOrder: true,
})

/**
 * The address of the YooKassa payment page from the result of `initiatePayment('yookassa')`.
 * Send the buyer there: `window.location.assign(url)`.
 */
export const getConfirmationUrl = (result: unknown): string | null => {
  if (typeof result !== 'object' || result === null) return null

  const url = (result as { confirmationUrl?: unknown }).confirmationUrl

  return typeof url === 'string' && url.startsWith('https://') ? url : null
}

export type PaymentStatus = {
  /** `not_found` also covers "not your transaction"; `unknown` is a server error. */
  status: 'canceled' | 'not_found' | 'pending' | 'succeeded' | 'unknown'
  cancellation?: { party?: string; reason?: string }
}

/**
 * Asks the server how the payment ended, for the return page. Never throws: a network
 * failure is `unknown`.
 */
export const getPaymentStatus = async ({
  transaction,
  email,
  apiRoute = '/api',
}: {
  transaction: string
  /** Required for guests: the email of the order. */
  email?: string
  apiRoute?: string
}): Promise<PaymentStatus> => {
  const params = new URLSearchParams({ transaction })

  if (email) params.set('email', email)

  try {
    const response = await fetch(`${apiRoute}/payments/yookassa/status?${params.toString()}`, {
      credentials: 'include',
    })
    const body = (await response.json()) as PaymentStatus

    return typeof body?.status === 'string' ? body : { status: 'unknown' }
  } catch {
    return { status: 'unknown' }
  }
}

type RetryOptions = {
  /** Default 8. */
  attempts?: number
  /** Default 2000 ms. */
  delayMs?: number
  /**
   * Checked after each failed attempt; return true to stop retrying and throw the last error
   * (for example when the payment is known to be canceled).
   */
  shouldStop?: () => boolean | Promise<boolean>
}

/**
 * Confirms the order on the return page. Some payment methods (for example SBP) become
 * final a few seconds after the buyer returns, so a failed confirmation is retried.
 *
 *   const result = await confirmWithRetry(() =>
 *     confirmOrder('yookassa', { additionalData: { transactionID, customerEmail } }),
 *     { shouldStop: async () => (await getPaymentStatus({ transaction })).status === 'canceled' },
 *   )
 */
export const confirmWithRetry = async <T>(
  run: () => Promise<T>,
  { attempts = 8, delayMs = 2000, shouldStop }: RetryOptions = {},
): Promise<T> => {
  let lastError: unknown

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      lastError = error

      if (attempt >= attempts) break

      if (shouldStop && (await shouldStop())) break

      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }

  throw lastError
}
