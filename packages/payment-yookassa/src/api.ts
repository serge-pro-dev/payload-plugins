const DEFAULT_BASE_URL = 'https://api.yookassa.ru/v3'
const DEFAULT_TIMEOUT_MS = 15_000

export type YooKassaPaymentStatus = 'pending' | 'waiting_for_capture' | 'succeeded' | 'canceled'

export type YooKassaPayment = {
  id: string
  status: YooKassaPaymentStatus
  paid: boolean
  amount: { value: string; currency: string }
  confirmation?: { type: string; confirmation_url?: string }
  metadata?: Record<string, string>
  cancellation_details?: { party?: string; reason?: string }
  /** What the buyer paid with; present once the buyer has chosen a method. */
  payment_method?: { type?: string; title?: string; card?: { last4?: string } }
  test?: boolean
}

export type CreatePaymentBody = {
  amount: { value: string; currency: string }
  capture: boolean
  confirmation: { type: 'redirect'; return_url: string }
  description?: string
  metadata?: Record<string, string>
  receipt?: Record<string, unknown>
}

export class YooKassaApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'YooKassaApiError'
    this.status = status
    this.code = code
  }
}

export type YooKassaClientOptions = {
  shopId: string
  secretKey: string
  timeoutMs?: number
  baseUrl?: string
}

export type YooKassaClient = ReturnType<typeof createYooKassaClient>

/** Minimal YooKassa API v3 client: only what the adapter needs. */
export const createYooKassaClient = ({
  shopId,
  secretKey,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  baseUrl = DEFAULT_BASE_URL,
}: YooKassaClientOptions) => {
  const authorization = `Basic ${Buffer.from(`${shopId}:${secretKey}`).toString('base64')}`

  const request = async <T>(
    method: 'GET' | 'POST',
    path: string,
    options: { body?: unknown; idempotenceKey?: string } = {},
  ): Promise<T> => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: authorization,
        'Content-Type': 'application/json',
        ...(options.idempotenceKey ? { 'Idempotence-Key': options.idempotenceKey } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    })

    const text = await response.text()
    let json: unknown

    try {
      json = text ? JSON.parse(text) : undefined
    } catch {
      json = undefined
    }

    if (!response.ok) {
      const error = (json ?? {}) as { code?: string; description?: string; parameter?: string }
      const details = [error.code, error.description, error.parameter].filter(Boolean).join(': ')

      throw new YooKassaApiError(
        `YooKassa API ${response.status}${details ? ` (${details})` : ''}`,
        response.status,
        error.code,
      )
    }

    return json as T
  }

  return {
    createPayment: (body: CreatePaymentBody, idempotenceKey: string) =>
      request<YooKassaPayment>('POST', '/payments', { body, idempotenceKey }),

    getPayment: (id: string) => request<YooKassaPayment>('GET', `/payments/${encodeURIComponent(id)}`),
  }
}
