import {
  type AttributionTouch,
  type AttributionTouchName,
  DEFAULT_FIRST_TOUCH_COOKIE,
  DEFAULT_LAST_TOUCH_COOKIE,
  MAX_COOKIE_LENGTH,
  isValidCookieName,
  sanitizeTouch,
} from './contract.js'

export type ReadAttributionOptions = {
  /** Defaults to "utm_first_touch". */
  firstTouchCookie?: string
  /** Defaults to "utm_last_touch". */
  lastTouchCookie?: string
}

const getCookieNames = (options: ReadAttributionOptions) => ({
  first_touch: isValidCookieName(options.firstTouchCookie)
    ? options.firstTouchCookie
    : DEFAULT_FIRST_TOUCH_COOKIE,
  last_touch: isValidCookieName(options.lastTouchCookie)
    ? options.lastTouchCookie
    : DEFAULT_LAST_TOUCH_COOKIE,
})

/** Returns the raw (still URL-encoded) value of a cookie from a Cookie header. */
export function readCookie(cookieHeader: string | null | undefined, name: string): string | null {
  if (!cookieHeader) return null

  const prefix = `${name}=`

  for (const part of cookieHeader.split(';')) {
    const item = part.trim()

    if (item.startsWith(prefix)) return item.slice(prefix.length)
  }

  return null
}

/**
 * Reads one attribution touch from a Cookie header.
 * Returns null when the cookie is missing (normal for direct traffic),
 * malformed, too large or has an unsupported contract version.
 */
export function readAttributionTouch(
  cookieHeader: string | null | undefined,
  touch: AttributionTouchName,
  options: ReadAttributionOptions = {},
): AttributionTouch | null {
  const raw = readCookie(cookieHeader, getCookieNames(options)[touch])

  if (!raw || raw.length > MAX_COOKIE_LENGTH + 500) return null

  try {
    return sanitizeTouch(JSON.parse(decodeURIComponent(raw)))
  } catch {
    return null
  }
}

/** Reads both touches at once. */
export function readAttribution(
  cookieHeader: string | null | undefined,
  options: ReadAttributionOptions = {},
): Record<AttributionTouchName, AttributionTouch | null> {
  return {
    first_touch: readAttributionTouch(cookieHeader, 'first_touch', options),
    last_touch: readAttributionTouch(cookieHeader, 'last_touch', options),
  }
}
