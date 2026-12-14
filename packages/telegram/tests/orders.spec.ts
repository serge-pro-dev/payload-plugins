import type { OrderSummary } from '@serge-pro-dev/payload-plugins-shared/order-summary'
import { describe, expect, it } from 'vitest'

import { buildOrderMessage, DEFAULT_ORDER_MESSAGE } from '../src/orders.js'

const summary: OrderSummary = {
  id: 42,
  amount: 6100000,
  currency: 'RUB',
  customerName: 'Анна Иванова',
  customerPhone: '+79001234567',
  customerEmail: 'anna@example.com',
  items: [
    { title: 'MacBook Air — 512 GB', quantity: 1, unitAmount: 5900000 },
    { title: 'Чехол', quantity: 2, unitAmount: 100000 },
  ],
  delivery: { title: 'Курьером', amount: 20000, date: '2026-12-12', comment: 'Позвоните за час' },
  address: 'Москва, ул. Тверская, 1',
  paymentMethod: 'cod_cash',
  paymentStatus: 'unpaid',
  quick: false,
  touch: { utm_source: 'google' },
}

describe('buildOrderMessage', () => {
  it('fills the default message with the data of the order', () => {
    const text = buildOrderMessage(DEFAULT_ORDER_MESSAGE, summary, {
      adminUrl: 'https://shop.example/admin/collections/orders/42',
    })

    expect(text).toContain('Новый заказ №42')
    expect(text).toContain('Покупатель: Анна Иванова')
    expect(text).toContain('Телефон: +79001234567')
    expect(text).toContain('Оплата: Наличными при получении (не оплачен)')
    expect(text).toContain('• MacBook Air — 512 GB × 1')
    expect(text).toContain('• Чехол × 2')
    expect(text).toContain('Доставка: Курьером')
    expect(text).toContain('Адрес: Москва, ул. Тверская, 1')
    expect(text).toContain('Желаемая дата: 12.12.2026')
    expect(text).toContain('Комментарий: Позвоните за час')
    expect(text).toContain('https://shop.example/admin/collections/orders/42')
  })

  it('writes the amounts with the currency', () => {
    const text = buildOrderMessage('{{order.amount}}', summary)

    expect(text).toMatch(/^61\s000,00\s₽$/)
  })

  it('leaves out a line with nothing to show', () => {
    const { delivery: _delivery, address: _address, ...bare } = summary
    const text = buildOrderMessage(DEFAULT_ORDER_MESSAGE, bare)

    expect(text).not.toContain('Доставка')
    expect(text).not.toContain('Адрес')
    expect(text).not.toContain('Желаемая дата')
    expect(text).not.toContain('Комментарий')
    expect(text).not.toContain('{{')
  })

  it('marks a quick order and leaves the mark out of an ordinary one', () => {
    expect(buildOrderMessage(DEFAULT_ORDER_MESSAGE, { ...summary, quick: true })).toContain(
      'Быстрый заказ: позвоните покупателю',
    )
    expect(buildOrderMessage(DEFAULT_ORDER_MESSAGE, summary)).not.toContain('Быстрый заказ')
  })

  it('says that the delivery is free', () => {
    const text = buildOrderMessage('{{delivery}}', {
      ...summary,
      delivery: { title: 'Самовывоз', amount: 0 },
    })

    expect(text).toBe('Самовывоз (бесплатно)')
  })

  it('gives the UTM data of the buyer', () => {
    expect(buildOrderMessage('Источник: {{utm.source}}', summary)).toBe('Источник: google')
    expect(buildOrderMessage('Источник: {{utm.source}}', { ...summary, touch: null })).toBe('')
  })

  it('keeps a code of a payment method that it does not know', () => {
    expect(buildOrderMessage('{{paymentMethod}}', { ...summary, paymentMethod: 'bepaid' })).toBe(
      'bepaid',
    )
  })

  it('cuts the message to the limit of Telegram', () => {
    expect(buildOrderMessage('{{customerName}}', { ...summary, customerName: 'я'.repeat(5000) })).toHaveLength(
      4096,
    )
  })
})
