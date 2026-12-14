/** One delivery method as saved in the settings global (prices in major units, e.g. rubles). */
export type DeliveryMethodSetting = {
  id?: null | string
  title?: null | string
  description?: null | string
  enabled?: boolean | null
  /** Price in major units. */
  price?: null | number
  /** The delivery is free when the goods cost this much or more (major units). Empty = never free. */
  freeFrom?: null | number
  /** ISO country codes this method serves, separated by commas. Empty = every country. */
  countries?: null | string | string[]
  /** Whether the checkout shows the delivery address for this method. On by default. */
  askAddress?: boolean | null
  /** Ask the buyer for the wanted delivery date. */
  askDate?: boolean | null
}

/** "ru, BY;kz" -> ["RU", "BY", "KZ"]. Also accepts a list. */
export const parseCountries = (value: unknown): string[] => {
  const parts = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[\s,;]+/) : []

  return parts
    .filter((part): part is string => typeof part === 'string')
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean)
}

/** A method the buyer can choose, with its price for this cart. `amount` is in minor units. */
export type DeliveryOption = {
  id: string
  title: string
  description?: string
  amount: number
  free: boolean
  /** `false` when the checkout does not show the address form for this method (pickup). Absent means shown. */
  showAddress?: false
  /** Absent when the buyer is not asked for a date. */
  askDate?: boolean
}

// toPrecision removes the binary noise (1.005 * 100 = 100.49999999999999) before rounding.
export const toMinorUnits = (value: number, decimals = 2): number =>
  Math.round(Number((value * 10 ** decimals).toPrecision(15)))

const isUsable = (method: DeliveryMethodSetting): method is DeliveryMethodSetting & {
  id: string
  title: string
} =>
  method.enabled !== false &&
  typeof method.id === 'string' &&
  method.id.trim() !== '' &&
  typeof method.title === 'string' &&
  method.title.trim() !== '' &&
  typeof method.price === 'number' &&
  Number.isFinite(method.price) &&
  method.price >= 0

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const MAX_COMMENT_LENGTH = 500

const isRealDate = (value: string): boolean => {
  if (!ISO_DATE.test(value)) return false

  const date = new Date(`${value}T00:00:00Z`)

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/**
 * What the buyer added to the delivery: the wanted date (`deliveryDate`, only for a method
 * that asks for it) and a comment (`deliveryComment`). `undefined` when there is nothing to
 * save. Throws for a date that does not exist or is in the past.
 */
export const deliveryDetails = (
  option: Pick<DeliveryOption, 'askDate'>,
  data: unknown,
  now: Date = new Date(),
): Record<string, unknown> | undefined => {
  const source = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
  const details: Record<string, unknown> = {}

  const date = typeof source.deliveryDate === 'string' ? source.deliveryDate.trim() : ''

  if (option.askDate && date) {
    // The buyer's day may be ahead of UTC, so yesterday (UTC) is still accepted.
    const earliest = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

    if (!isRealDate(date) || date < earliest) throw new Error('The delivery date is not valid')

    details.date = date
  }

  const comment = typeof source.deliveryComment === 'string' ? source.deliveryComment.trim() : ''

  if (comment) details.comment = comment.slice(0, MAX_COMMENT_LENGTH)

  return Object.keys(details).length > 0 ? details : undefined
}

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

const MAX_CODE_LENGTH = 40

/**
 * The code of a delivery method made from its title: "Курьером по Минску" -> "kurerom-po-minsku".
 * Latin letters, digits and dashes only; never empty. The code is saved in the order, the manager
 * does not need to see it.
 */
export const slugifyCode = (title: string): string => {
  const slug = title
    .toLowerCase()
    .split('')
    .map((char) => TRANSLIT[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_CODE_LENGTH)
    .replace(/-+$/, '')

  return slug || 'method'
}

/** The code, or the code with a number ("courier-2") when it is taken already. */
export const uniqueCode = (code: string, taken: Iterable<string>): string => {
  const used = new Set(taken)

  if (!used.has(code)) return code

  let number = 2

  while (used.has(`${code}-${number}`)) number++

  return `${code}-${number}`
}

// The admin panel gives every new row of a list an id of its own (24 hex digits or a UUID).
const GENERATED_ID = /^([0-9a-f]{24}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/**
 * Is this a code that someone chose (or the title made), and not empty or the id that the admin
 * panel made up for a new row? The field is named `id`, like the id of a row, so a new method
 * may arrive with that made-up id in it.
 */
export const isRealCode = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && !GENERATED_ID.test(value.trim())

/** Is any delivery method set up? When not, the shop works without delivery. */
export const hasDeliveryMethods = (methods: unknown): boolean =>
  Array.isArray(methods) && methods.some((method) => isUsable(method as DeliveryMethodSetting))

type OptionsArgs = {
  methods: unknown
  /** Cost of the goods in minor units. */
  subtotal: number
  /** ISO country code of the delivery address. */
  country?: null | string
  decimals?: number
}

/** The methods available for this country, priced for this cart. */
export const availableOptions = ({
  country,
  decimals = 2,
  methods,
  subtotal,
}: OptionsArgs): DeliveryOption[] => {
  if (!Array.isArray(methods)) return []

  const code = typeof country === 'string' ? country.trim().toUpperCase() : ''
  const options: DeliveryOption[] = []
  const seen = new Set<string>()

  for (const method of methods as DeliveryMethodSetting[]) {
    if (!isUsable(method)) continue

    const id = method.id.trim()

    // A repeated id would make the choice ambiguous: the first one wins.
    if (seen.has(id)) continue

    seen.add(id)

    const countries = parseCountries(method.countries)

    if (countries.length > 0 && !countries.includes(code)) continue

    const free =
      typeof method.freeFrom === 'number' &&
      Number.isFinite(method.freeFrom) &&
      method.freeFrom > 0 &&
      subtotal >= toMinorUnits(method.freeFrom, decimals)

    options.push({
      id,
      title: method.title.trim(),
      ...(method.description?.trim() ? { description: method.description.trim() } : {}),
      amount: free ? 0 : toMinorUnits(method.price as number, decimals),
      free,
      ...(method.askAddress === false ? { showAddress: false as const } : {}),
      ...(method.askDate === true ? { askDate: true } : {}),
    })
  }

  return options
}
