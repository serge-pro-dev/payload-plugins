import { describe, expect, it } from 'vitest'

import {
  availableOptions,
  deliveryDetails,
  hasDeliveryMethods,
  isRealCode,
  parseCountries,
  slugifyCode,
  toMinorUnits,
  uniqueCode,
} from '../src/quote.js'

const methods = [
  { id: 'courier', title: 'Courier', price: 350, freeFrom: 5000, countries: 'RU' },
  { id: 'pickup', title: 'Pickup', price: 0 },
  { id: 'post', title: 'Post', price: 200.5, countries: 'ru, by', description: ' 5-7 days ' },
  { id: 'off', title: 'Disabled', price: 10, enabled: false },
]

describe('toMinorUnits', () => {
  it('converts without floating point drift', () => {
    expect(toMinorUnits(350)).toBe(35000)
    expect(toMinorUnits(200.5)).toBe(20050)
    expect(toMinorUnits(19.99)).toBe(1999)
    expect(toMinorUnits(1.005, 2)).toBe(101)
  })
})

describe('parseCountries', () => {
  it('splits by commas, semicolons and spaces and upper-cases', () => {
    expect(parseCountries('ru, BY;kz  am')).toEqual(['RU', 'BY', 'KZ', 'AM'])
    expect(parseCountries(' ')).toEqual([])
    expect(parseCountries(undefined)).toEqual([])
    expect(parseCountries(['ru', ' by '])).toEqual(['RU', 'BY'])
  })
})

describe('hasDeliveryMethods', () => {
  it('is false for empty, disabled or invalid lists', () => {
    expect(hasDeliveryMethods(undefined)).toBe(false)
    expect(hasDeliveryMethods([])).toBe(false)
    expect(hasDeliveryMethods([{ id: 'x', title: 'X', price: 1, enabled: false }])).toBe(false)
    expect(hasDeliveryMethods([{ id: '', title: 'X', price: 1 }])).toBe(false)
    expect(hasDeliveryMethods([{ id: 'x', title: 'X', price: -1 }])).toBe(false)
  })

  it('is true with at least one usable method', () => {
    expect(hasDeliveryMethods(methods)).toBe(true)
  })
})

describe('availableOptions', () => {
  it('filters by country and skips disabled methods', () => {
    const ru = availableOptions({ methods, subtotal: 100000, country: 'RU' })

    expect(ru.map((item) => item.id)).toEqual(['courier', 'pickup', 'post'])

    const by = availableOptions({ methods, subtotal: 100000, country: 'by' })

    expect(by.map((item) => item.id)).toEqual(['pickup', 'post'])

    const hu = availableOptions({ methods, subtotal: 100000, country: 'HU' })

    expect(hu.map((item) => item.id)).toEqual(['pickup'])
  })

  it('prices in minor units and trims text', () => {
    const options = availableOptions({ methods, subtotal: 100000, country: 'RU' })

    expect(options.find((item) => item.id === 'courier')?.amount).toBe(35000)
    expect(options.find((item) => item.id === 'post')).toMatchObject({
      amount: 20050,
      description: '5-7 days',
    })
  })

  it('makes the delivery free from the threshold, inclusive', () => {
    const below = availableOptions({ methods, subtotal: 499999, country: 'RU' })
    const at = availableOptions({ methods, subtotal: 500000, country: 'RU' })

    expect(below.find((item) => item.id === 'courier')).toMatchObject({ amount: 35000, free: false })
    expect(at.find((item) => item.id === 'courier')).toMatchObject({ amount: 0, free: true })
  })

  it('keeps the first of repeated ids', () => {
    const options = availableOptions({
      methods: [
        { id: 'a', title: 'First', price: 1 },
        { id: 'a', title: 'Second', price: 2 },
      ],
      subtotal: 0,
    })

    expect(options).toHaveLength(1)
    expect(options[0]?.title).toBe('First')
  })

  it('returns nothing for a country-less address when every method is limited', () => {
    expect(
      availableOptions({ methods: [{ id: 'a', title: 'A', price: 1, countries: ['RU'] }], subtotal: 0 }),
    ).toEqual([])
  })

  it('tells what the buyer is asked: the date, and whether to show the address', () => {
    const [plain, asking] = availableOptions({
      methods: [
        { id: 'a', title: 'A', price: 1 },
        { id: 'b', title: 'B', price: 1, askDate: true, askAddress: false },
      ],
      subtotal: 0,
    })

    expect(plain).not.toHaveProperty('askDate')
    expect(plain).not.toHaveProperty('showAddress')
    expect(asking).toMatchObject({ askDate: true, showAddress: false })
  })

  it('shows the address unless the method turns it off', () => {
    const [on, unset] = availableOptions({
      methods: [
        { id: 'a', title: 'A', price: 1, askAddress: true },
        { id: 'b', title: 'B', price: 1, askAddress: null },
      ],
      subtotal: 0,
    })

    expect(on).not.toHaveProperty('showAddress')
    expect(unset).not.toHaveProperty('showAddress')
  })
})

describe('deliveryDetails', () => {
  const now = new Date('2026-12-10T10:00:00Z')

  it('keeps the date only for a method that asks for it', () => {
    expect(deliveryDetails({ askDate: true }, { deliveryDate: '2026-12-12' }, now)).toEqual({
      date: '2026-12-12',
    })
    expect(deliveryDetails({}, { deliveryDate: '2026-12-12' }, now)).toBeUndefined()
  })

  it('keeps a trimmed comment, cut to 500 characters', () => {
    expect(deliveryDetails({}, { deliveryComment: '  Call before  ' }, now)).toEqual({
      comment: 'Call before',
    })
    expect(
      (deliveryDetails({}, { deliveryComment: 'x'.repeat(900) }, now)?.comment as string).length,
    ).toBe(500)
  })

  it('refuses a date that does not exist, is in the past or is not a date', () => {
    expect(() => deliveryDetails({ askDate: true }, { deliveryDate: '2026-02-30' }, now)).toThrow()
    expect(() => deliveryDetails({ askDate: true }, { deliveryDate: '2026-12-01' }, now)).toThrow()
    expect(() => deliveryDetails({ askDate: true }, { deliveryDate: 'tomorrow' }, now)).toThrow()
  })

  it('still accepts the day that is already today for a buyer ahead of UTC', () => {
    expect(deliveryDetails({ askDate: true }, { deliveryDate: '2026-12-09' }, now)).toEqual({
      date: '2026-12-09',
    })
  })

  it('is undefined when the buyer added nothing', () => {
    expect(deliveryDetails({ askDate: true }, {}, now)).toBeUndefined()
    expect(deliveryDetails({ askDate: true }, undefined, now)).toBeUndefined()
  })
})

describe('slugifyCode', () => {
  it('makes a Latin code from a Russian title', () => {
    expect(slugifyCode('Курьером по Минску (бесплатно)')).toBe('kurerom-po-minsku-besplatno')
    expect(slugifyCode('Самовывоз')).toBe('samovyvoz')
    expect(slugifyCode('СДЭК')).toBe('sdek')
  })

  it('keeps Latin titles and digits', () => {
    expect(slugifyCode('Express 24')).toBe('express-24')
  })

  it('is never empty', () => {
    expect(slugifyCode('!!!')).toBe('method')
    expect(slugifyCode('')).toBe('method')
  })

  it('is short and does not end with a dash', () => {
    const code = slugifyCode(`${'a'.repeat(39)} ${'b'.repeat(20)}`)

    expect(code.length).toBeLessThanOrEqual(40)
    expect(code.endsWith('-')).toBe(false)
  })

  it('gives a code that the settings accept', () => {
    expect(slugifyCode('Доставка «по Беларуси»')).toMatch(/^[a-z0-9_-]+$/)
  })
})

describe('isRealCode', () => {
  it('accepts a code that someone chose or the title made', () => {
    expect(isRealCode('courier')).toBe(true)
    expect(isRealCode('kurerom-po-minsku')).toBe(true)
    expect(isRealCode('express-24')).toBe(true)
  })

  it('does not take for a code an empty value or the id of a new row', () => {
    expect(isRealCode(undefined)).toBe(false)
    expect(isRealCode('')).toBe(false)
    expect(isRealCode('  ')).toBe(false)
    expect(isRealCode('6759f3c2a1b4c5d6e7f80912')).toBe(false)
    expect(isRealCode('3f2504e0-4f89-41d3-9a0c-0305e82c3301')).toBe(false)
  })
})

describe('uniqueCode', () => {
  it('keeps a free code', () => {
    expect(uniqueCode('courier', ['pickup'])).toBe('courier')
  })

  it('adds a number to a taken one', () => {
    expect(uniqueCode('courier', ['courier'])).toBe('courier-2')
    expect(uniqueCode('courier', ['courier', 'courier-2'])).toBe('courier-3')
  })
})
