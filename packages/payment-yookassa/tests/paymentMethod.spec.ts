import { describe, expect, it } from 'vitest'

import { describePaymentMethod } from '../src/paymentMethod.js'

describe('describePaymentMethod', () => {
  it('is empty until a method is chosen', () => {
    expect(describePaymentMethod(undefined)).toBe('')
    expect(describePaymentMethod({})).toBe('')
  })

  it('names the method and adds the last digits of a card', () => {
    expect(describePaymentMethod({ type: 'bank_card', card: { last4: '4477' } })).toBe(
      'Банковская карта *4477',
    )
    expect(describePaymentMethod({ type: 'yoo_money' })).toBe('ЮMoney')
    expect(describePaymentMethod({ type: 'sbp' })).toBe('СБП')
  })

  it('falls back to the title and then to the type for an unknown method', () => {
    expect(describePaymentMethod({ type: 'new_method', title: 'Новый способ' })).toBe('Новый способ')
    expect(describePaymentMethod({ type: 'new_method' })).toBe('new_method')
  })
})
