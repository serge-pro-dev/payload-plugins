/**
 * Ecommerce amounts are integers in minor units (kopecks for RUB).
 * YooKassa wants a decimal string with a dot: "1500.00".
 */
export const formatAmount = (minor: number, decimals = 2): string => {
  if (!Number.isSafeInteger(minor) || minor < 0) {
    throw new Error('Amount must be a non-negative integer in minor units')
  }

  if (decimals === 0) return String(minor)

  const factor = 10 ** decimals
  const whole = Math.floor(minor / factor)
  const fraction = String(minor % factor).padStart(decimals, '0')

  return `${whole}.${fraction}`
}

/**
 * Parses a YooKassa amount string back into minor units.
 * Returns null for anything that is not a plain non-negative decimal or has
 * more precision than `decimals` (so "10.005" never rounds silently).
 */
export const parseAmount = (value: unknown, decimals = 2): number | null => {
  if (typeof value !== 'string') return null

  const match = /^(\d+)(?:\.(\d+))?$/.exec(value.trim())

  if (!match) return null

  const whole = match[1] ?? '0'
  const fraction = (match[2] ?? '').padEnd(decimals, '0')

  if (/[1-9]/.test(fraction.slice(decimals))) return null

  const minor = Number(whole) * 10 ** decimals + Number(fraction.slice(0, decimals) || '0')

  return Number.isSafeInteger(minor) ? minor : null
}
