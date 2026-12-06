import { describe, expect, it } from 'vitest'

import { buildReceipt, sumLines, truncate, type OrderLine } from '../src/receipt.js'

const lines: OrderLine[] = [
  { description: 'T-shirt', quantity: 2, unitAmount: 150000, vatCode: 4 },
  { description: 'Hat', quantity: 1, unitAmount: 99900 },
]

describe('sumLines', () => {
  it('sums quantity * price', () => {
    expect(sumLines(lines)).toBe(399900)
    expect(sumLines([])).toBe(0)
  })
})

describe('buildReceipt', () => {
  it('builds items, customer and defaults', () => {
    const receipt = buildReceipt({
      lines,
      currency: 'RUB',
      customerEmail: 'a@b.ru',
      options: { defaultVatCode: 1 },
    })

    expect(receipt.customer).toEqual({ email: 'a@b.ru' })
    expect(receipt.items).toHaveLength(2)
    expect(receipt.items[0]).toEqual({
      description: 'T-shirt',
      quantity: 2,
      amount: { value: '1500.00', currency: 'RUB' },
      vat_code: 4,
      payment_mode: 'full_payment',
      payment_subject: 'commodity',
    })
    // The product without its own VAT code gets the default one.
    expect(receipt.items[1]?.vat_code).toBe(1)
    expect('tax_system_code' in receipt).toBe(false)
  })

  it('sends tax_system_code only when configured', () => {
    const receipt = buildReceipt({
      lines,
      currency: 'RUB',
      customerEmail: 'a@b.ru',
      options: { taxSystemCode: 2 },
    })

    expect(receipt.tax_system_code).toBe(2)
  })

  it('item amounts add up to the payment amount', () => {
    const receipt = buildReceipt({ lines, currency: 'RUB', customerEmail: 'a@b.ru', options: {} })
    const total = receipt.items.reduce(
      (sum, item) => sum + Math.round(Number(item.amount.value) * 100) * item.quantity,
      0,
    )

    expect(total).toBe(sumLines(lines))
  })

  it('truncates long descriptions to 128 characters', () => {
    const receipt = buildReceipt({
      lines: [{ description: 'x'.repeat(300), quantity: 1, unitAmount: 100 }],
      currency: 'RUB',
      customerEmail: 'a@b.ru',
      options: {},
    })

    expect(receipt.items[0]?.description).toHaveLength(128)
    expect(truncate('short', 128)).toBe('short')
  })

  it('lets a line override the subject of payment (delivery is a service)', () => {
    const receipt = buildReceipt({
      lines: [
        { description: 'Hat', quantity: 1, unitAmount: 1000 },
        { description: 'Delivery', quantity: 1, unitAmount: 300, paymentSubject: 'service', vatCode: 4 },
      ],
      currency: 'RUB',
      customerEmail: 'a@b.ru',
      options: { paymentSubject: 'commodity' },
    })

    expect(receipt.items.map((item) => item.payment_subject)).toEqual(['commodity', 'service'])
    expect(receipt.items[1]?.vat_code).toBe(4)
  })

  it('rejects invalid input', () => {
    const base = { currency: 'RUB', customerEmail: 'a@b.ru', options: {} }

    expect(() => buildReceipt({ ...base, lines: [] })).toThrow()
    expect(() =>
      buildReceipt({ ...base, lines: [{ description: 'a', quantity: 0, unitAmount: 100 }] }),
    ).toThrow()
    expect(() =>
      buildReceipt({ ...base, lines: [{ description: 'a', quantity: 1, unitAmount: 0 }] }),
    ).toThrow()
    expect(() =>
      buildReceipt({ ...base, lines: [{ description: 'a', quantity: 1, unitAmount: 100 }], options: { defaultVatCode: 99 } }),
    ).toThrow()
  })
})
