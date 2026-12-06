export type MessageLanguage = 'en' | 'ru'

type Texts = Record<MessageLanguage, string>

const GENERIC: Texts = {
  en: 'The payment was not completed. No money has been charged. You can try again or choose another payment method.',
  ru: 'Оплата не прошла, деньги не списаны. Попробуйте ещё раз или выберите другой способ оплаты.',
}

const REASONS: Record<string, Texts> = {
  '3d_secure_failed': {
    en: 'The 3-D Secure check failed. Please try again and enter the confirmation code from your bank.',
    ru: 'Не удалось пройти проверку 3-D Secure. Попробуйте ещё раз и введите код подтверждения из банка.',
  },
  call_issuer: {
    en: 'The bank declined the payment. Please contact your bank or use another card.',
    ru: 'Банк отклонил платёж. Свяжитесь с банком или используйте другую карту.',
  },
  card_expired: {
    en: 'The card has expired. Please use another card.',
    ru: 'Срок действия карты истёк. Используйте другую карту.',
  },
  country_forbidden: {
    en: 'Payments from the country of this card are not accepted. Please use another payment method.',
    ru: 'Платежи с карт этой страны не принимаются. Выберите другой способ оплаты.',
  },
  fraud_suspected: {
    en: 'The payment was declined as suspicious. Please use another payment method.',
    ru: 'Платёж отклонён как подозрительный. Выберите другой способ оплаты.',
  },
  general_decline: {
    en: 'The bank declined the payment without giving a reason. Please contact your bank or use another card.',
    ru: 'Банк отклонил платёж без объяснения причин. Свяжитесь с банком или используйте другую карту.',
  },
  identification_required: {
    en: 'This payment method requires identification of its owner. Please use another payment method.',
    ru: 'Для этого способа оплаты нужна идентификация владельца. Выберите другой способ оплаты.',
  },
  insufficient_funds: {
    en: 'There are not enough funds. Top up the balance or use another payment method.',
    ru: 'Недостаточно средств. Пополните баланс или выберите другой способ оплаты.',
  },
  invalid_card_number: {
    en: 'The card number is wrong. Please check it and try again.',
    ru: 'Неправильный номер карты. Проверьте его и попробуйте ещё раз.',
  },
  invalid_csc: {
    en: 'The security code (CVC/CVV) is wrong. Please check it and try again.',
    ru: 'Неправильный код безопасности (CVC/CVV). Проверьте его и попробуйте ещё раз.',
  },
  issuer_unavailable: {
    en: 'The bank is unavailable right now. Please try again later or use another card.',
    ru: 'Банк сейчас недоступен. Попробуйте позже или используйте другую карту.',
  },
  payment_method_limit_exceeded: {
    en: 'The limit of this payment method is exceeded. Please use another payment method.',
    ru: 'Превышен лимит для этого способа оплаты. Выберите другой способ оплаты.',
  },
  payment_method_restriction: {
    en: 'This payment method is restricted by its issuer. Please use another payment method.',
    ru: 'Этот способ оплаты ограничен банком. Выберите другой способ оплаты.',
  },
  permission_revoked: {
    en: 'The payment permission was revoked. Please use another payment method.',
    ru: 'Разрешение на платёж отозвано. Выберите другой способ оплаты.',
  },
  internal_timeout: {
    en: 'The payment could not be processed in time. Please try again.',
    ru: 'Платёж не удалось обработать вовремя. Попробуйте ещё раз.',
  },
  expired_on_confirmation: {
    en: 'The payment was not completed in time and has expired. Please try again.',
    ru: 'Время на оплату вышло. Попробуйте ещё раз.',
  },
  canceled_by_merchant: {
    en: 'The payment was canceled by the shop. Please contact us.',
    ru: 'Платёж отменён магазином. Свяжитесь с нами.',
  },
}

/** Buyer-friendly text for a YooKassa cancellation reason. Unknown reasons get a generic one. */
export const cancellationMessage = (
  reason: string | null | undefined,
  language: MessageLanguage = 'ru',
): string => (reason ? (REASONS[reason] ?? GENERIC) : GENERIC)[language]
