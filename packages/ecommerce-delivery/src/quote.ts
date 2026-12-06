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
    })
  }

  return options
}
