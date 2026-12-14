import { describe, expect, it } from 'vitest'

import {
  getDocumentID,
  getRelationshipID,
  normalizeEmail,
  priceCartItems,
  snapshotItems,
  sumItems,
} from '../src/cart.js'

describe('getDocumentID', () => {
  it('takes the id of a populated document or a plain id, keeping its type', () => {
    expect(getDocumentID({ id: 7 })).toBe(7)
    expect(getDocumentID(7)).toBe(7)
    expect(getDocumentID('abc')).toBe('abc')
  })

  it('rejects what is not an id', () => {
    expect(getDocumentID(undefined)).toBeUndefined()
    expect(getDocumentID(null)).toBeUndefined()
    expect(getDocumentID('  ')).toBeUndefined()
    expect(getDocumentID(Number.NaN)).toBeUndefined()
    expect(getDocumentID({})).toBeUndefined()
  })
})

describe('getRelationshipID', () => {
  it('compares a number and its string form as the same id', () => {
    expect(getRelationshipID({ id: 7 })).toBe('7')
    expect(getRelationshipID('7')).toBe('7')
  })
})

describe('normalizeEmail', () => {
  it('trims and lowercases', () => {
    expect(normalizeEmail('  Anna@Example.COM ')).toBe('anna@example.com')
  })

  it('rejects an empty or non-text value', () => {
    expect(normalizeEmail('   ')).toBeUndefined()
    expect(normalizeEmail(5)).toBeUndefined()
  })
})

describe('sumItems', () => {
  it('adds up price times quantity', () => {
    expect(
      sumItems([
        { product: 1, quantity: 2, unitAmount: 1500, title: 'A' },
        { product: 2, variant: 3, quantity: 1, unitAmount: 990, title: 'B' },
      ]),
    ).toBe(3990)
  })

  it('is zero for no items', () => {
    expect(sumItems([])).toBe(0)
  })
})

describe('snapshotItems', () => {
  it('keeps product, variant and quantity only', () => {
    expect(
      snapshotItems([
        { product: { id: 1 }, quantity: 2, id: 'row-1' },
        { product: 2, variant: { id: 5 }, quantity: 1 },
      ]),
    ).toEqual([
      { product: 1, quantity: 2 },
      { product: 2, quantity: 1, variant: 5 },
    ])
  })

  it('refuses no items and invalid items', () => {
    expect(() => snapshotItems([])).toThrow()
    expect(() => snapshotItems(undefined)).toThrow()
    expect(() => snapshotItems([{ product: 1 }])).toThrow()
    expect(() => snapshotItems(['x'])).toThrow()
  })
})

describe('priceCartItems', () => {
  // A request whose database holds these documents; the browser's numbers are not used.
  const database: Record<string, Record<string, Record<string, unknown>>> = {
    products: {
      '1': { title: 'Phone', priceInRUB: 50000 },
      '2': { title: 'Case', priceInRUB: 1200 },
      '3': { title: 'Cable', priceInRUB: 300, inventory: 2 },
    },
    variants: {
      '7': { title: 'Black', priceInRUB: 400, inventory: 0 },
      '8': { title: 'Red' },
      '9': { title: '256 GB', priceInRUB: 55000 },
    },
  }

  const req = {
    payload: {
      findByID: async ({ collection, id }: { collection: string; id: number | string }) => {
        const doc = database[collection]?.[String(id)]

        if (!doc) throw new Error('Not found')

        return doc
      },
    },
  } as never

  const options = { req, currency: 'rub', productsSlug: 'products', variantsSlug: 'variants' }

  it('reads the price of the product and of the variant from the database', async () => {
    const items = await priceCartItems({
      ...options,
      items: [
        { product: 2, quantity: 3 },
        { product: 1, variant: 9, quantity: 1 },
      ],
    })

    expect(items).toEqual([
      { product: 2, quantity: 3, unitAmount: 1200, title: 'Case' },
      { product: 1, variant: 9, quantity: 1, unitAmount: 55000, title: 'Phone — 256 GB' },
    ])
    expect(sumItems(items)).toBe(58600)
  })

  it('uses the price of the product when the variant has no price of its own', async () => {
    const items = await priceCartItems({
      ...options,
      items: [{ product: 1, variant: 8, quantity: 1 }],
    })

    expect(items).toEqual([
      { product: 1, variant: 8, quantity: 1, unitAmount: 50000, title: 'Phone — Red' },
    ])
  })

  it('reports the stock of the product, or of the variant when there is one', async () => {
    const [cable] = await priceCartItems({ ...options, items: [{ product: 3, quantity: 1 }] })
    const [black] = await priceCartItems({
      ...options,
      items: [{ product: 1, variant: 7, quantity: 1 }],
    })
    const [untracked] = await priceCartItems({ ...options, items: [{ product: 2, quantity: 1 }] })

    expect(cable).toMatchObject({ inventory: 2 })
    expect(black).toMatchObject({ inventory: 0 })
    expect(untracked).not.toHaveProperty('inventory')
  })

  it('refuses an item that has no price in the currency of the order', async () => {
    await expect(
      priceCartItems({ ...options, currency: 'BYN', items: [{ product: 1, quantity: 1 }] }),
    ).rejects.toThrow('no price in BYN')
  })

  it('refuses an invalid quantity and an item without a product', async () => {
    await expect(priceCartItems({ ...options, items: [{ product: 1, quantity: 0 }] })).rejects.toThrow(
      'quantity',
    )
    await expect(priceCartItems({ ...options, items: [{ quantity: 1 }] })).rejects.toThrow('no product')
  })
})
