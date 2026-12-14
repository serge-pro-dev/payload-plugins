import { describe, expect, it } from 'vitest'

import { deliveryDetailFields, deliveryGroupHooks, flattenDelivery } from '../src/order-delivery.js'

describe('flattenDelivery', () => {
  it('turns `details` into the date and the comment', () => {
    expect(
      flattenDelivery({
        methodID: 'courier',
        title: 'Курьером',
        amount: 20000,
        details: { date: '2026-12-12', comment: 'Позвоните за час' },
      }),
    ).toEqual({
      methodID: 'courier',
      title: 'Курьером',
      amount: 20000,
      date: '2026-12-12',
      comment: 'Позвоните за час',
    })
  })

  it('takes only what the buyer gave', () => {
    expect(flattenDelivery({ title: 'Курьером', details: { comment: 'test' } })).toEqual({
      title: 'Курьером',
      comment: 'test',
    })
    expect(flattenDelivery({ title: 'Курьером', details: {} })).toEqual({ title: 'Курьером' })
  })

  it('does not overwrite a date or a comment that is already there', () => {
    expect(
      flattenDelivery({ date: '2026-12-20', details: { date: '2026-12-12', comment: 'new' } }),
    ).toEqual({ date: '2026-12-20', comment: 'new' })
  })

  it('leaves a value in another shape as it is', () => {
    const flat = { title: 'Курьером', date: '2026-12-12' }

    expect(flattenDelivery(flat)).toBe(flat)
    expect(flattenDelivery(undefined)).toBeUndefined()
    expect(flattenDelivery(null)).toBeNull()
    expect(flattenDelivery('x')).toBe('x')
  })
})

describe('deliveryGroupHooks', () => {
  it('runs flattenDelivery before the data is validated', async () => {
    const [hook] = deliveryGroupHooks.beforeValidate

    expect(await hook?.({ value: { details: { comment: 'test' } } } as never)).toEqual({
      comment: 'test',
    })
  })
})

describe('deliveryDetailFields', () => {
  it('has a text field for the date and a textarea for the comment', () => {
    expect(deliveryDetailFields().map((field) => [(field as { name: string }).name, field.type])).toEqual([
      ['date', 'text'],
      ['comment', 'textarea'],
    ])
  })
})
