import {
  ATTRIBUTION_PARAMS,
  readAttribution,
  type AttributionTouch,
  type AttributionTouchName,
} from '@serge-pro-dev/payload-plugins-shared/utm'

export type TelegramUTMMode = 'first_touch' | 'last_touch' | 'both'

export type TelegramUTM = {
  /**
   * Placeholder values for the message template:
   *   utm.source, utm.medium, utm.campaign, utm.term, utm.content, utm.gclid, ...
   *   utm.landing_page, utm.referrer
   * resolved from the selected touch (first touch when mode is "both"), plus
   *   utm.first.* and utm.last.* for an explicit choice.
   */
  values: Record<string, string>
  /** Ready-to-append text block, empty when there is no attribution data. */
  block: string
}

const TOUCH_SLUGS = { first_touch: 'first', last_touch: 'last' } as const
const TOUCH_LABELS = { first_touch: 'first touch', last_touch: 'last touch' } as const

const FIELD_KEYS = [...ATTRIBUTION_PARAMS, 'landing_page', 'referrer'] as const

// utm_source -> source; gclid, landing_page stay as they are.
const toShortName = (key: string) => key.replace(/^utm_/, '')

const touchToLines = (touch: AttributionTouch): string[] =>
  FIELD_KEYS.flatMap((key) => {
    const value = touch[key]

    return value ? [`${toShortName(key)}: ${value}`] : []
  })

export function getTelegramUTM(
  cookieHeader: string | null | undefined,
  mode: TelegramUTMMode,
): TelegramUTM {
  return getTelegramUTMFromTouches(readAttribution(cookieHeader), mode)
}

/** Same as getTelegramUTM, for touches that were already read (queued jobs). */
export function getTelegramUTMFromTouches(
  touches: Record<AttributionTouchName, AttributionTouch | null>,
  mode: TelegramUTMMode,
): TelegramUTM {
  const primary: AttributionTouchName = mode === 'last_touch' ? 'last_touch' : 'first_touch'

  const values: Record<string, string> = {}

  for (const name of ['first_touch', 'last_touch'] as const) {
    const touch = touches[name]

    if (!touch) continue

    for (const key of FIELD_KEYS) {
      const value = touch[key]

      if (!value) continue

      values[`utm.${TOUCH_SLUGS[name]}.${toShortName(key)}`] = value

      if (name === primary) values[`utm.${toShortName(key)}`] = value
    }
  }

  const shown = (mode === 'both' ? ['first_touch', 'last_touch'] : [primary]) as AttributionTouchName[]

  const sections = shown.flatMap((name) => {
    const touch = touches[name]

    return touch ? [{ name, lines: touchToLines(touch).join('\n') }] : []
  })

  // On a visitor's first campaign visit both touches are identical: show them once.
  const [firstSection, secondSection] = sections
  const merged =
    sections.length === 2 && firstSection!.lines === secondSection!.lines
      ? [`UTM (first and last touch):\n${firstSection!.lines}`]
      : sections.map(({ name, lines }) => `UTM (${TOUCH_LABELS[name]}):\n${lines}`)

  return { values, block: merged.join('\n\n') }
}
