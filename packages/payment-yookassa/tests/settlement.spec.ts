import { describe, expect, it } from 'vitest'

import type { YooKassaPayment } from '../src/api.js'
import { PaymentNotCompletedError, validateSettlement } from '../src/settlement.js'

const transaction = {
  id: 7,
  paymentMethod: 'yookassa',
  amount: 399900,
  currency: 'RUB',
  cart: 12,
  customerEmail: 'Guest@Shop.ru',
  yookassa: { paymentID: 'pay-1' },
}

const payment: YooKassaPayment = {
  id: 'pay-1',
  status: 'succeeded',
  paid: true,
  amount: { value: '3999.00', currency: 'RUB' },
  metadata: { transactionID: '7', cartID: '12' },
}

const guest = { transaction, payment, canonicalCartID: 12, user: null, customerEmail: ' guest@shop.ru ' }

describe('validateSettlement', () => {
  it('accepts a matching paid payment for a guest (email is normalized)', () => {
    expect(() => validateSettlement(guest)).not.toThrow()
  })

  it('accepts a matching paid payment for the signed-in customer', () => {
    const { customerEmail: _email, ...forUser } = transaction

    expect(() =>
      validateSettlement({
        transaction: { ...forUser, customer: 5 },
        payment,
        canonicalCartID: '12',
        user: { id: '5' },
      }),
    ).not.toThrow()
  })

  it('rejects another buyer', () => {
    expect(() => validateSettlement({ ...guest, customerEmail: 'other@shop.ru' })).toThrow(/email/)
    expect(() => validateSettlement({ ...guest, user: { id: 5 } })).toThrow(/customer/)
  })

  it('rejects another cart, payment or transaction', () => {
    expect(() => validateSettlement({ ...guest, canonicalCartID: 13 })).toThrow(/cart/)
    expect(() =>
      validateSettlement({ ...guest, payment: { ...payment, id: 'pay-2' } }),
    ).toThrow(/does not match/)
    expect(() =>
      validateSettlement({
        ...guest,
        payment: { ...payment, metadata: { transactionID: '8', cartID: '12' } },
      }),
    ).toThrow(/metadata/)
    expect(() =>
      validateSettlement({ ...guest, transaction: { ...transaction, paymentMethod: 'stripe' } }),
    ).toThrow(/YooKassa/)
  })

  it('rejects a different amount or currency', () => {
    expect(() =>
      validateSettlement({
        ...guest,
        payment: { ...payment, amount: { value: '1.00', currency: 'RUB' } },
      }),
    ).toThrow(/amount/)
    expect(() =>
      validateSettlement({
        ...guest,
        payment: { ...payment, amount: { value: '3999.00', currency: 'USD' } },
      }),
    ).toThrow(/currency/)
  })

  it('reports an unpaid payment separately, after the identity checks', () => {
    for (const status of ['pending', 'waiting_for_capture', 'canceled'] as const) {
      expect(() =>
        validateSettlement({ ...guest, payment: { ...payment, status, paid: false } }),
      ).toThrow(PaymentNotCompletedError)
    }

    // A foreign payment is a mismatch even when it is unpaid.
    expect(() =>
      validateSettlement({
        ...guest,
        payment: { ...payment, id: 'pay-2', status: 'pending', paid: false },
      }),
    ).toThrow(/does not match/)
  })
})
