/**
 * UTM attribution cookie contract (version 1).
 *
 * Writers (a browser script) and readers (server hooks) only share this
 * contract: cookie names plus a small JSON shape. They never import each other,
 * so any plugin can read cookies written by any writer that follows it.
 *
 * Cookie value: encodeURIComponent(JSON.stringify(touch))
 *   {
 *     "v": 1,
 *     "utm_source": "google", ...            // only params that were present
 *     "landing_page": "https://site.com/lp", // origin + path, no query string
 *     "referrer": "https://google.com/",     // origin + path, no query string
 *     "captured_at": "2026-11-28T12:00:00.000Z"
 *   }
 *
 * Cookies are client-controlled, so every reader must treat them as untrusted
 * input and run them through sanitizeTouch().
 */

export const UTM_CONTRACT_VERSION = 1

/**
 * The one attribution cookie: the first campaign visit of the visitor. It is written once and
 * never overwritten. (Earlier versions also wrote "utm_last_touch"; nothing reads it any more.)
 */
export const DEFAULT_UTM_COOKIE = 'utm_first_touch'
export const DEFAULT_COOKIE_LIFETIME_DAYS = 60

export const ATTRIBUTION_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
  'yclid',
  'fbclid',
  'msclkid',
  'ttclid',
] as const

export const MAX_VALUE_LENGTH = 200
export const MAX_URL_LENGTH = 300
/** Max length of the URL-encoded cookie value. Browsers drop cookies above ~4 KB. */
export const MAX_COOKIE_LENGTH = 3500

export type AttributionParam = (typeof ATTRIBUTION_PARAMS)[number]
export type AttributionTouch = Partial<Record<AttributionParam, string>> & {
  landing_page?: string
  referrer?: string
  captured_at?: string
}

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/g
const COOKIE_NAME_PATTERN = /^[A-Za-z0-9_-]{1,64}$/

export const isValidCookieName = (name: unknown): name is string =>
  typeof name === 'string' && COOKIE_NAME_PATTERN.test(name)

const clean = (value: unknown, maxLength: number): string | undefined => {
  if (typeof value !== 'string') return undefined

  const result = value.replace(CONTROL_CHARACTERS, '').trim().slice(0, maxLength)

  return result || undefined
}

/**
 * Validates parsed cookie JSON. Returns null when the value is not an object,
 * has an unknown contract version, or contains no attribution parameter at all.
 * Unknown keys are dropped, non-string values are ignored, strings are cleaned
 * of control characters and truncated.
 *
 * Cookies written before the contract had a version have no "v" and are accepted.
 */
export function sanitizeTouch(input: unknown): AttributionTouch | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null

  const raw = input as Record<string, unknown>

  if (raw.v !== undefined && raw.v !== UTM_CONTRACT_VERSION) return null

  const touch: AttributionTouch = {}
  let hasParam = false

  for (const key of ATTRIBUTION_PARAMS) {
    const value = clean(raw[key], MAX_VALUE_LENGTH)

    if (value) {
      touch[key] = value
      hasParam = true
    }
  }

  if (!hasParam) return null

  const landingPage = clean(raw.landing_page, MAX_URL_LENGTH)
  const referrer = clean(raw.referrer, MAX_URL_LENGTH)
  const capturedAt = clean(raw.captured_at, 40)

  if (landingPage) touch.landing_page = landingPage
  if (referrer) touch.referrer = referrer
  if (capturedAt) touch.captured_at = capturedAt

  return touch
}
