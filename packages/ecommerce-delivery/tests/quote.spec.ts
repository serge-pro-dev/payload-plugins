import { describe, expect, it } from 'vitest'

import { availableOptions, hasDeliveryMethods, parseCountries, toMinorUnits } from '../src/quote.js'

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
})
