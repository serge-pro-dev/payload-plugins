import {
  type AttributionTouch,
  DEFAULT_UTM_COOKIE,
  MAX_COOKIE_LENGTH,
  isValidCookieName,
  sanitizeTouch,
} from './contract.js'

export type ReadAttributionOptions = {
  /** Name of the attribution cookie. Defaults to "utm_first_touch". */
  cookie?: string
}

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
 * Reads the attribution of the visitor (the first campaign visit) from a Cookie header.
 * Returns null when the cookie is missing (normal for direct traffic),
 * malformed, too large or has an unsupported contract version.
 */
export function readAttributionTouch(
  cookieHeader: string | null | undefined,
  options: ReadAttributionOptions = {},
): AttributionTouch | null {
  const name = isValidCookieName(options.cookie) ? options.cookie : DEFAULT_UTM_COOKIE
  const raw = readCookie(cookieHeader, name)

  if (!raw || raw.length > MAX_COOKIE_LENGTH + 500) return null

  try {
    return sanitizeTouch(JSON.parse(decodeURIComponent(raw)))
  } catch {
    return null
  }
}
