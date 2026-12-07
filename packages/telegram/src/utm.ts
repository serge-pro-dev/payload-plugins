import {
  ATTRIBUTION_PARAMS,
  readAttributionTouch,
  type AttributionTouch,
} from '@serge-pro-dev/payload-plugins-shared/utm'

export type TelegramUTM = {
  /**
   * Placeholder values for the message template:
   *   utm.source, utm.medium, utm.campaign, utm.term, utm.content, utm.gclid, ...
   *   utm.landing_page, utm.referrer
   */
  values: Record<string, string>
  /** Ready-to-append text block, empty when there is no attribution data. */
  block: string
}

const FIELD_KEYS = [...ATTRIBUTION_PARAMS, 'landing_page', 'referrer'] as const

// utm_source -> source; gclid, landing_page stay as they are.
const toShortName = (key: string) => key.replace(/^utm_/, '')

export function getTelegramUTM(cookieHeader: string | null | undefined): TelegramUTM {
  return getTelegramUTMFromTouch(readAttributionTouch(cookieHeader))
}

/** Same as getTelegramUTM, for a touch that was already read (queued jobs). */
export function getTelegramUTMFromTouch(touch: AttributionTouch | null): TelegramUTM {
  if (!touch) return { values: {}, block: '' }

  const values: Record<string, string> = {}
  const lines: string[] = []

  for (const key of FIELD_KEYS) {
    const value = touch[key]

    if (!value) continue

    values[`utm.${toShortName(key)}`] = value
    lines.push(`${toShortName(key)}: ${value}`)
  }

  return { values, block: lines.length > 0 ? `UTM:\n${lines.join('\n')}` : '' }
}
