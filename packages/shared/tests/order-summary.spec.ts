import { describe, expect, it } from 'vitest'

import {
  formatMoney,
  paymentMethodLabel,
  paymentStatusLabel,
  populateOrder,
  summarizeOrder,
} from '../src/order-summary.js'

// An order loaded with depth 2, as the plugins get it.
const order = {
  id: 42,
  amount: 6100000,
  currency: 'rub',
  customerName: 'Анна Иванова',
  customerPhone: '+79001234567',
  customerEmail: 'anna@example.com',
  paymentMethod: 'cod_cash',
  paymentStatus: 'unpaid',
  items: [
    {
      product: { id: 1, title: 'MacBook Air', priceInRUB: 5900000 },
      variant: { id: 9, title: '512 GB', priceInRUB: 5900000 },
      quantity: 1,
    },
    { product: { id: 2, title: 'Чехол', priceInRUB: 100000 }, quantity: 2 },
  ],
  delivery: {
    methodID: 'courier',
    title: 'Курьером',
    amount: 20000,
    details: { date: '2026-12-12', comment: 'Позвоните за час' },
  },
  shippingAddress: {
    country: 'RU',
    city: 'Москва',
    addressLine1: 'ул. Тверская, 1',
    addressLine2: 'кв. 5',
  },
  transactions: [{ id: 7, utm: { utm_source: 'google', utm_medium: 'cpc' } }],
}

describe('summarizeOrder', () => {
  it('reads the buyer, the amount, the payment and the delivery', () => {
    expect(summarizeOrder(order)).toMatchObject({
      id: 42,
      amount: 6100000,
      currency: 'RUB',
      customerName: 'Анна Иванова',
      customerPhone: '+79001234567',
      customerEmail: 'anna@example.com',
      paymentMethod: 'cod_cash',
      paymentStatus: 'unpaid',
      quick: false,
      address: 'Москва, ул. Тверская, 1, кв. 5',
      delivery: {
        title: 'Курьером',
        amount: 20000,
        date: '2026-12-12',
        comment: 'Позвоните за час',
      },
    })
  })

  it('reads the date and the comment from the fields of the delivery group, as the admin panel saves them', () => {
    const summary = summarizeOrder({
      ...order,
      delivery: { title: 'Курьером', amount: 20000, date: '2026-12-13', comment: 'Домофон не работает' },
    })

    expect(summary.delivery).toEqual({
      title: 'Курьером',
      amount: 20000,
      date: '2026-12-13',
      comment: 'Домофон не работает',
    })
  })

  it('reads the items with the title of the variant and the price of one unit', () => {
    expect(summarizeOrder(order).items).toEqual([
      { title: 'MacBook Air — 512 GB', quantity: 1, unitAmount: 5900000 },
      { title: 'Чехол', quantity: 2, unitAmount: 100000 },
    ])
  })

  it('takes the traffic source from the transaction', () => {
    expect(summarizeOrder(order).touch).toEqual({ utm_source: 'google', utm_medium: 'cpc' })
  })

  it('knows a quick order by its payment method', () => {
    expect(summarizeOrder({ ...order, paymentMethod: 'one_click' }).quick).toBe(true)
  })

  it('takes the e-mail of a signed-in customer when the order has none of its own', () => {
    const { customerEmail: _removed, ...withoutEmail } = order

    expect(
      summarizeOrder({ ...withoutEmail, customer: { id: 3, email: 'user@example.com' } })
        .customerEmail,
    ).toBe('user@example.com')
  })

  it('copes with a bare order', () => {
    const summary = summarizeOrder({ id: 1, amount: 100, currency: 'RUB' })

    expect(summary.items).toEqual([])
    expect(summary.touch).toBeNull()
    expect(summary.quick).toBe(false)
    expect(summary).not.toHaveProperty('delivery')
    expect(summary).not.toHaveProperty('address')
  })

  it('names a product that was not populated by its id', () => {
    expect(
      summarizeOrder({ id: 1, amount: 100, currency: 'RUB', items: [{ product: 5, quantity: 1 }] })
        .items,
    ).toEqual([{ title: 'Товар 5', quantity: 1 }])
  })

  it('refuses what is not an order', () => {
    expect(() => summarizeOrder(null)).toThrow()
    expect(() => summarizeOrder({ amount: 100 })).toThrow()
  })
})

describe('populateOrder', () => {
  const database: Record<string, Record<string, Record<string, unknown>>> = {
    products: { '1': { id: 1, title: 'MacBook Air', priceInRUB: 5900000 } },
    variants: { '9': { id: 9, title: '512 GB' } },
    transactions: { '7': { id: 7, utm: { utm_source: 'google' } } },
  }

  const calls: Record<string, unknown>[] = []

  const payload = {
    findByID: async (args: { collection: string; id: number | string }) => {
      calls.push(args)

      const doc = database[args.collection]?.[String(args.id)]

      if (!doc) throw new Error('Not found')

      return doc
    },
  } as never

  const hookOrder = {
    id: 42,
    amount: 5900000,
    currency: 'RUB',
    items: [{ product: 1, variant: 9, quantity: 1 }],
    transactions: [7],
  }

  it('fills in what the hook has only as ids, so the order can be summarized', async () => {
    const summary = summarizeOrder(await populateOrder({ payload, order: hookOrder }))

    expect(summary.items).toEqual([
      { title: 'MacBook Air — 512 GB', quantity: 1, unitAmount: 5900000 },
    ])
    expect(summary.touch).toEqual({ utm_source: 'google' })
  })

  it('reads on its own connection: without `req`, so it cannot break the transaction of the order', async () => {
    calls.length = 0

    await populateOrder({ payload, order: hookOrder })

    expect(calls.length).toBeGreaterThan(0)
    expect(calls.every((call) => !('req' in call))).toBe(true)
  })

  it('keeps an id that cannot be read, and does not throw', async () => {
    const populated = await populateOrder({
      payload,
      order: { ...hookOrder, items: [{ product: 404, quantity: 2 }], transactions: [404] },
    })

    expect(populated.items).toEqual([{ product: 404, variant: undefined, quantity: 2 }])
    expect(populated.transactions).toEqual([404])
    expect(summarizeOrder(populated).items).toEqual([{ title: 'Товар 404', quantity: 2 }])
  })

  it('does not read what is already populated', async () => {
    calls.length = 0

    await populateOrder({
      payload,
      order: { ...hookOrder, items: [{ product: { id: 1, title: 'X' }, quantity: 1 }], transactions: [] },
    })

    expect(calls).toEqual([])
  })
})

describe('labels', () => {
  it('names the payment methods and statuses, and keeps an unknown code as it is', () => {
    expect(paymentMethodLabel('yookassa')).toBe('Картой онлайн')
    expect(paymentMethodLabel('bepaid')).toBe('bepaid')
    expect(paymentMethodLabel(undefined)).toBeUndefined()
    expect(paymentStatusLabel('paid')).toBe('оплачен')
    expect(paymentStatusLabel('unpaid')).toBe('не оплачен')
  })
})

describe('formatMoney', () => {
  it('writes an amount of minor units with the currency', () => {
    expect(formatMoney(5900000, 'RUB')).toMatch(/^59\s000,00\s₽$/)
  })

  it('shows the number and the code for what is not a currency code', () => {
    expect(formatMoney(100, 'x')).toBe('1.00 x')
  })
})
