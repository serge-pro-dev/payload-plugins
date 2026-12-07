import type { YooKassaPayment } from './api.js'

const TYPE_LABELS: Record<string, string> = {
  bank_card: 'Банковская карта',
  yoo_money: 'ЮMoney',
  sbp: 'СБП',
  sberbank: 'SberPay',
  tinkoff_bank: 'T-Pay',
  mobile_balance: 'Баланс телефона',
  installments: 'Рассрочка',
  cash: 'Наличные',
  qiwi: 'QIWI',
  alfabank: 'Альфа-Клик',
  webmoney: 'WebMoney',
}

/**
 * What the buyer paid with, in words for the admin panel: "Банковская карта *4477",
 * "ЮMoney", "СБП". Empty while the buyer has not chosen a method yet.
 */
export const describePaymentMethod = (method: YooKassaPayment['payment_method']): string => {
  if (!method?.type) return ''

  const label = TYPE_LABELS[method.type] ?? method.title ?? method.type
  const last4 = method.card?.last4

  return last4 ? `${label} *${last4}` : label
}
