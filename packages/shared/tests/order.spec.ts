import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { orderPaymentFields, paymentOf, withOrderStatuses } from '../src/order.js'

const statusField = {
  name: 'status',
  type: 'select',
  options: [
    { value: 'processing', label: 'Processing' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ],
} as unknown as Field

const statusValues = (fields: Field[]): string[] => {
  const field = fields.find((item) => 'name' in item && item.name === 'status') as unknown as {
    options: { value: string }[]
  }

  return field.options.map((option) => option.value)
}

describe('withOrderStatuses', () => {
  it('adds the new statuses right after "processing" and keeps the rest', () => {
    const result = withOrderStatuses({ slug: 'orders', fields: [statusField] })

    expect(statusValues(result.fields)).toEqual([
      'processing',
      'awaiting_address',
      'shipped',
      'completed',
      'cancelled',
    ])
  })

  it('appends the payment status and the payment method', () => {
    const result = withOrderStatuses({ slug: 'orders', fields: [statusField] })
    const names = result.fields.map((field) => ('name' in field ? field.name : undefined))

    expect(names).toEqual(['status', 'paymentStatus', 'paymentMethod'])
  })

  it('does not touch the original collection and does not add a status twice', () => {
    const collection = { slug: 'orders', fields: [statusField] }
    const once = withOrderStatuses(collection)
    const twice = withOrderStatuses({ ...once, fields: once.fields.slice(0, 1) })

    expect(collection.fields).toHaveLength(1)
    expect(statusValues(collection.fields)).toEqual(['processing', 'completed', 'cancelled'])
    expect(statusValues(twice.fields).filter((value) => value === 'shipped')).toHaveLength(1)
  })
})

describe('payment fields', () => {
  it('start unpaid, the method is read-only', () => {
    const [status, method] = orderPaymentFields() as unknown as {
      defaultValue?: string
      admin: { readOnly?: boolean }
    }[]

    expect(status?.defaultValue).toBe('unpaid')
    expect(method?.admin.readOnly).toBe(true)
  })
})

describe('paymentOf', () => {
  it('describes a paid and an unpaid order', () => {
    expect(paymentOf('yookassa', true)).toEqual({ paymentMethod: 'yookassa', paymentStatus: 'paid' })
    expect(paymentOf('cod_cash', false)).toEqual({
      paymentMethod: 'cod_cash',
      paymentStatus: 'unpaid',
    })
  })
})
