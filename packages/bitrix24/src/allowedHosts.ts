/**
 * Allowlist for Bitrix24 webhook hosts.
 *
 * The webhook URL is entered in the admin panel and called by the server, so it
 * must not be allowed to point at arbitrary hosts (SSRF). Cloud portals are
 * subdomains of the domains below (best effort list, extend it if your region
 * is missing). Self-hosted Bitrix24 and other domains are added with the
 * `allowedHosts` plugin option or the BITRIX24_ALLOWED_HOSTS environment
 * variable (comma separated): exact hosts (crm.example.com) or wildcard
 * subdomains (*.example.com).
 */
export const DEFAULT_BITRIX24_HOST_SUFFIXES = [
  'bitrix24.ru',
  'bitrix24.com',
  'bitrix24.by',
  'bitrix24.kz',
  'bitrix24.de',
  'bitrix24.eu',
  'bitrix24.es',
  'bitrix24.fr',
  'bitrix24.it',
  'bitrix24.pl',
  'bitrix24.in',
  'bitrix24.ua',
  'bitrix24.uk',
  'bitrix24.vn',
  'bitrix24.id',
  'bitrix24.jp',
  'bitrix24.cn',
  'bitrix24.la',
  'bitrix24.mx',
  'bitrix24.com.br',
  'bitrix24.com.tr',
]

/** The webhook is invalid or not allowed. Retrying cannot fix it. */
export class Bitrix24ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'Bitrix24ConfigError'
  }
}

const normalizeHost = (host: string) => host.trim().toLowerCase().replace(/\.$/, '')

/** Merges the plugin option with the BITRIX24_ALLOWED_HOSTS environment variable. */
export const resolveAllowedHosts = (option?: string[]): string[] =>
  [...(option || []), ...(process.env.BITRIX24_ALLOWED_HOSTS || '').split(',')]
    .map(normalizeHost)
    .filter(Boolean)

export const isAllowedBitrix24Host = (hostname: string, extraHosts: string[] = []): boolean => {
  const host = normalizeHost(hostname)

  if (DEFAULT_BITRIX24_HOST_SUFFIXES.some((suffix) => host.endsWith(`.${suffix}`))) return true

  return extraHosts.some((pattern) =>
    pattern.startsWith('*.') ? host.endsWith(pattern.slice(1)) : host === pattern,
  )
}

/**
 * Validates an incoming webhook URL (https, no credentials, default port, no
 * query or hash, /rest/<user>/<token>/ path, allowed host) and returns it.
 * Throws Bitrix24ConfigError otherwise. The error message never contains the URL
 * because the path holds the webhook secret.
 */
export function parseBitrix24Webhook(raw: string, extraHosts: string[] = []): URL {
  let url: URL

  try {
    url = new URL(raw.trim())
  } catch {
    throw new Bitrix24ConfigError('Invalid Bitrix24 webhook URL')
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    !/^\/rest\/[^/]+\/[^/]+\/?$/.test(url.pathname)
  ) {
    throw new Bitrix24ConfigError('Invalid Bitrix24 webhook URL')
  }

  if (!isAllowedBitrix24Host(url.hostname, extraHosts)) {
    throw new Bitrix24ConfigError(
      `Bitrix24 webhook host "${url.hostname}" is not allowed. Add it to the allowedHosts plugin option or BITRIX24_ALLOWED_HOSTS.`,
    )
  }

  return url
}
