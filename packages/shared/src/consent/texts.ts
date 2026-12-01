import { l } from '../i18n.js'

export type ConsentLanguage = 'ru' | 'en'

/** Admin labels of the banner texts ({ en, ru }: the language of the admin, not of the site). */
export const CONSENT_TEXT_FIELDS = [
  { key: 'title', label: l('Banner title', 'Заголовок баннера') },
  { key: 'description', label: l('Banner text', 'Текст баннера'), multiline: true },
  { key: 'policyLabel', label: l('Policy link text', 'Текст ссылки на политику') },
  { key: 'acceptAll', label: l('Accept all button', 'Кнопка «Принять все»') },
  { key: 'rejectAll', label: l('Reject button', 'Кнопка «Отклонить»') },
  { key: 'manage', label: l('Manage button', 'Кнопка «Настроить»') },
  {
    key: 'compactText',
    label: l(
      'Compact banner text ({link} is replaced by the link)',
      'Компактный баннер: текст ({link} заменяется ссылкой)',
    ),
  },
  { key: 'compactLinkLabel', label: l('Compact banner link text', 'Компактный баннер: текст ссылки') },
  { key: 'compactAccept', label: l('Compact banner accept button', 'Компактный баннер: кнопка «Принять»') },
  { key: 'settingsTitle', label: l('Settings title', 'Заголовок настроек') },
  { key: 'settingsDescription', label: l('Settings text', 'Текст настроек'), multiline: true },
  { key: 'save', label: l('Save choice button', 'Кнопка «Сохранить выбор»') },
  { key: 'close', label: l('Close button (accessibility label)', 'Кнопка «Закрыть» (подпись для доступности)') },
  { key: 'necessaryTitle', label: l('Necessary: title', 'Необходимые: заголовок') },
  { key: 'necessaryDescription', label: l('Necessary: description', 'Необходимые: описание'), multiline: true },
  { key: 'analyticsTitle', label: l('Analytics: title', 'Аналитика: заголовок') },
  { key: 'analyticsDescription', label: l('Analytics: description', 'Аналитика: описание'), multiline: true },
  { key: 'marketingTitle', label: l('Marketing: title', 'Маркетинг: заголовок') },
  { key: 'marketingDescription', label: l('Marketing: description', 'Маркетинг: описание'), multiline: true },
] as const

export type ConsentTextKey = (typeof CONSENT_TEXT_FIELDS)[number]['key']
export type ConsentTexts = Record<ConsentTextKey, string>

export const DEFAULT_TEXTS: Record<ConsentLanguage, ConsentTexts> = {
  ru: {
    title: 'Мы используем cookie, чтобы сайт работал лучше',
    description: 'Нажимая «Принять все», вы соглашаетесь на использование всех cookie.',
    policyLabel: 'Подробнее в политике cookie',
    acceptAll: 'Принять все',
    rejectAll: 'Отклонить',
    manage: 'Настроить',
    compactText: 'Мы используем {link} для аналитики и рекламы.',
    compactLinkLabel: 'cookie',
    compactAccept: 'Принять',
    settingsTitle: 'Настройки cookie',
    settingsDescription: 'Выберите, какие cookie можно использовать.',
    save: 'Сохранить выбор',
    close: 'Закрыть',
    necessaryTitle: 'Необходимые',
    necessaryDescription: 'Нужны для работы сайта. Отключить их нельзя.',
    analyticsTitle: 'Аналитика',
    analyticsDescription: 'Статистика посещений и UTM-метки: Яндекс Метрика, Google Analytics.',
    marketingTitle: 'Маркетинг',
    marketingDescription: 'Реклама и ретаргетинг.',
  },
  en: {
    title: 'We use cookies to improve your experience',
    description: 'By clicking “Accept all”, you agree to the use of all cookies.',
    policyLabel: 'Read our cookie policy',
    acceptAll: 'Accept all',
    rejectAll: 'Reject',
    manage: 'Manage cookies',
    compactText: 'We use {link} for analytics and ads.',
    compactLinkLabel: 'cookies',
    compactAccept: 'Accept',
    settingsTitle: 'Cookie settings',
    settingsDescription: 'Choose which cookies we may use.',
    save: 'Save choice',
    close: 'Close',
    necessaryTitle: 'Necessary',
    necessaryDescription: 'Required for the site to work. They cannot be turned off.',
    analyticsTitle: 'Analytics',
    analyticsDescription: 'Visit statistics and UTM tags: Google Analytics, Yandex Metrica.',
    marketingTitle: 'Marketing',
    marketingDescription: 'Advertising and retargeting.',
  },
}

/** Saved texts win; empty values fall back to the language defaults. */
export const resolveTexts = (
  saved: Partial<Record<ConsentTextKey, unknown>> | null | undefined,
  language: ConsentLanguage = 'ru',
): ConsentTexts => {
  const defaults = DEFAULT_TEXTS[language] ?? DEFAULT_TEXTS.ru
  const result = { ...defaults }

  for (const { key } of CONSENT_TEXT_FIELDS) {
    const value = saved?.[key]

    if (typeof value === 'string' && value.trim()) result[key] = value
  }

  return result
}
