import type { Field, Tab } from 'payload'

import { l, type Localized } from '../i18n.js'
import type { AttributionTouch } from './contract.js'
import { type ReadAttributionOptions, readAttributionTouch } from './server.js'

/**
 * Read-only "Traffic source (UTM)" tab for a transaction and the helper that fills it.
 * The shop adds the tab to the transactions collection once; every payment adapter
 * (YooKassa, bePaid, ...) then saves the attribution of the buyer to the same place:
 *
 *   transactions: { transactionsCollectionOverride: ({ defaultCollection }) =>
 *     withAttributionTab(defaultCollection) }                                  // the shop
 *   payload.create({ collection, data: { utm: attributionData(cookie), ... } })  // the adapter
 *
 * The tab is hidden while nothing is saved. A field that did not come is not shown.
 */

/** The attribution as it is saved: the cookie of the visitor, with a valid date. */
export type StoredAttribution = AttributionTouch

/**
 * Attribution of the visitor, ready to be saved in the field of attributionTab().
 * {} for direct traffic (no cookie), so nothing is shown.
 */
export function attributionData(
  cookieHeader: string | null | undefined,
  options: ReadAttributionOptions = {},
): StoredAttribution {
  const touch = readAttributionTouch(cookieHeader, options)

  if (!touch) return {}

  const result: StoredAttribution = { ...touch }

  // The admin field is a date: a value that is not a date would fail the whole save.
  if (result.captured_at && Number.isNaN(Date.parse(result.captured_at))) {
    delete result.captured_at
  }

  return result
}

/** True when the value (or anything nested in it) is a non-empty string. */
const hasValue = (value: unknown): boolean =>
  typeof value === 'string'
    ? value !== ''
    : typeof value === 'object' && value !== null
      ? Object.values(value).some(hasValue)
      : false

/** Shows a field or a tab only when the sibling value of that name is filled. */
const whenFilled =
  (name: string) =>
  (_data: Record<string, unknown>, siblingData: Record<string, unknown> | undefined): boolean =>
    hasValue(siblingData?.[name])

const text = (name: string, en: string, ru: string): Field => ({
  name,
  type: 'text',
  label: l(en, ru),
  admin: { condition: whenFilled(name) },
})

const clickId = (name: string): Field => text(name, name, name)

const touchFields = (): Field[] => [
  {
    type: 'row',
    fields: [
      text('utm_source', 'Source', 'Источник'),
      text('utm_medium', 'Medium', 'Канал'),
      text('utm_campaign', 'Campaign', 'Кампания'),
    ],
  },
  {
    type: 'row',
    fields: [
      text('utm_term', 'Term', 'Ключевое слово'),
      text('utm_content', 'Content', 'Содержимое'),
      {
        name: 'captured_at',
        type: 'date',
        label: l('Captured at', 'Время'),
        admin: {
          condition: (_data: Record<string, unknown>, siblingData: Record<string, unknown>) =>
            Boolean(siblingData?.captured_at),
          date: { pickerAppearance: 'dayAndTime' },
        },
      },
    ],
  },
  { type: 'row', fields: [clickId('gclid'), clickId('yclid'), clickId('fbclid')] },
  { type: 'row', fields: [clickId('msclkid'), clickId('gbraid'), clickId('wbraid')] },
  clickId('ttclid'),
  text('landing_page', 'Landing page', 'Точка входа'),
  text('referrer', 'Referrer', 'Откуда пришёл'),
]

export type AttributionTabOptions = {
  /** Name of the group in the document. Default "utm". */
  name?: string
  /** Title of the tab. */
  label?: Localized
}

/**
 * A tab "Traffic source (UTM)": UTM tags, ad click IDs, landing page and referrer.
 * It is read-only and hidden while nothing is saved in it.
 */
export const attributionTab = (options: AttributionTabOptions = {}): Tab => {
  const name = options.name ?? 'utm'

  return {
    label: options.label ?? l('Traffic source (UTM)', 'Источник трафика (UTM)'),
    admin: { condition: whenFilled(name) },
    fields: [
      {
        name,
        type: 'group',
        label: false,
        admin: { hideGutter: true, readOnly: true },
        fields: touchFields(),
      },
    ],
  } as Tab
}

type CollectionWithFields = { fields: Field[] }

/**
 * For `transactionsCollectionOverride`: adds the attribution tab after the tabs of the
 * transactions collection of @payloadcms/plugin-ecommerce ("Transaction details", "Billing").
 */
export const withAttributionTab = <T extends CollectionWithFields>(
  collection: T,
  options: AttributionTabOptions = {},
): T => {
  let added = false

  const fields = collection.fields.map((field) => {
    if (added || field.type !== 'tabs') return field

    added = true

    return { ...field, tabs: [...field.tabs, attributionTab(options)] }
  })

  return { ...collection, fields }
}
