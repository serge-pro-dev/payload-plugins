import { describe, expect, it } from 'vitest'

import { settingsToReceipt } from '../src/settings.js'

describe('settingsToReceipt', () => {
  it('is off without settings or when receipts are disabled', () => {
    expect(settingsToReceipt(undefined)).toBe(false)
    expect(settingsToReceipt(null)).toBe(false)
    expect(settingsToReceipt({ receiptsEnabled: false, defaultVatCode: '4' })).toBe(false)
  })

  it('maps saved select values to numbers and strings', () => {
    expect(
      settingsToReceipt({
        receiptsEnabled: true,
        taxSystemCode: '2',
        defaultVatCode: '11',
        paymentSubject: 'service',
        paymentMode: 'full_prepayment',
      }),
    ).toEqual({
      taxSystemCode: 2,
      defaultVatCode: 11,
      paymentSubject: 'service',
      paymentMode: 'full_prepayment',
    })
  })

  it('maps the delivery VAT rate and ignores an empty one', () => {
    expect(settingsToReceipt({ receiptsEnabled: true, deliveryVatCode: '4' })).toEqual({
      deliveryVatCode: 4,
    })
    expect(settingsToReceipt({ receiptsEnabled: true, deliveryVatCode: null })).toEqual({})
  })

  it('leaves empty or unknown values to the adapter defaults', () => {
    expect(
      settingsToReceipt({
        receiptsEnabled: true,
        taxSystemCode: null,
        defaultVatCode: '99',
        paymentSubject: 'nonsense',
        paymentMode: undefined,
      }),
    ).toEqual({})
  })
})
