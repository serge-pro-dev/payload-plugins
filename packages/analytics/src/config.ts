import { ANALYTICS_GROUP, l, type Localized } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type {
  Field,
  GlobalConfig,
  NumberFieldSingleValidation,
  TextFieldSingleValidation,
} from 'payload'

import { revalidateAnalytics } from './hooks/revalidateAnalytics.js'
import { ANALYTICS_GLOBAL_SLUG } from './lib/constants.js'
import { GOOGLE_TAG_ID_ERROR, GOOGLE_TAG_ID_PATTERN } from './lib/googleTagId.js'

const MAX_SNIPPET_LENGTH = 50_000

// Validators are typed explicitly: inside the shared `fields` array TypeScript
// cannot infer the parameter types of an inline `validate` for text/number fields.
// Note: validators also run in the admin browser bundle, so no server-only
// imports (parse5 etc.) may be used here.
const validateGoogleTagId: TextFieldSingleValidation = (value, { siblingData }) => {
  if (!(siblingData as { enableGTM?: boolean } | undefined)?.enableGTM) return true

  return typeof value === 'string' && GOOGLE_TAG_ID_PATTERN.test(value)
    ? true
    : GOOGLE_TAG_ID_ERROR
}

const validateCookieLifetime: NumberFieldSingleValidation = (value) => {
  if (value == null) return true

  return Number.isInteger(value) && value >= 1 && value <= 365
    ? true
    : 'Enter a whole number from 1 to 365'
}

// Which consent category a script waits for. Used only when Consent Settings
// mode is Notice or Opt-in; with mode Off nothing is blocked.
const categoryField = (
  name: string,
  label: Localized,
  condition: string,
  defaultValue: 'none' | 'analytics' | 'marketing' = 'analytics',
): Field => ({
  name,
  type: 'radio',
  label,
  defaultValue,
  options: [
    { label: l('Not required', 'Не требуется'), value: 'none' },
    { label: l('Analytics', 'Аналитика'), value: 'analytics' },
    { label: l('Marketing', 'Маркетинг'), value: 'marketing' },
  ],
  admin: {
    layout: 'horizontal',
    description: l(
      'Consent category. Applies when Consent Settings mode is Notice or Opt-in. A <noscript> pixel cannot wait for consent, so it is not output while consent is active.',
      'Категория согласия. Действует, когда в настройках согласия включён режим «Уведомление» или «Только с согласия». Пиксель <noscript> не может ждать согласия, поэтому при активном согласии он не выводится.',
    ),
    condition: (_, siblingData) => Boolean(siblingData?.[condition]),
  },
})

export const createAnalyticsGlobal = (): GlobalConfig => ({
  slug: ANALYTICS_GLOBAL_SLUG,
  label: l('Analytics Settings', 'Настройки аналитики'),
  admin: { group: ANALYTICS_GROUP },

  hooks: {
    afterChange: [revalidateAnalytics],
  },

  access: {
    read: () => true,
    update: ({ req }) => Boolean(req.user),
  },

  fields: [
    {
      name: 'enableGTM',
      type: 'checkbox',
      label: l('Enable Google Tag', 'Включить Google Tag'),
      defaultValue: false,
      admin: {
        description: l(
          'Google Tag Manager, Google Analytics 4, Google tag or Google Ads.',
          'Google Tag Manager, Google Analytics 4, Google tag или Google Ads.',
        ),
      },
    },
    {
      name: 'gtmContainerId',
      type: 'text',
      label: l('Google Tag ID', 'ID Google Tag'),
      hooks: {
        beforeValidate: [
          ({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value),
        ],
      },
      validate: validateGoogleTagId,
      admin: {
        description: l(
          'GTM-XXXXXXX (Tag Manager), G-XXXXXXXXXX (Google Analytics 4), GT-XXXXXXX (Google tag) or AW-XXXXXXXXX (Google Ads). Use one ID: if your GA4 tag already lives inside Tag Manager, add only the GTM container to avoid duplicate page views.',
          'GTM-XXXXXXX (Tag Manager), G-XXXXXXXXXX (Google Analytics 4), GT-XXXXXXX (Google tag) или AW-XXXXXXXXX (Google Ads). Укажите один ID: если тег GA4 уже подключён внутри Tag Manager, добавьте только контейнер GTM, иначе просмотры страниц будут дублироваться.',
        ),
        width: '50%',
        condition: (_, siblingData) => Boolean(siblingData?.enableGTM),
      },
    },
    categoryField('googleTagCategory', l('Google Tag Consent', 'Согласие для Google Tag'), 'enableGTM'),
    {
      name: 'enableCustomScripts',
      type: 'checkbox',
      label: l('Enable Custom JavaScript', 'Включить Custom JavaScript'),
      defaultValue: false,
      admin: {
        description: l(
          'Avoid adding the same analytics tool here and through Google Tag Manager or another integration. This may cause duplicate page views and events.',
          'Не добавляйте один и тот же инструмент аналитики здесь и через Google Tag Manager или другую интеграцию: просмотры страниц и события могут дублироваться.',
        ),
      },
    },
    {
      name: 'customJavaScript',
      type: 'code',
      label: l('Custom JavaScript', 'Custom JavaScript'),
      validate: (value, { siblingData }) => {
        if (!(siblingData as { enableCustomScripts?: boolean } | undefined)?.enableCustomScripts) {
          return true
        }

        if (typeof value !== 'string' || !/<(script|noscript)[\s>]/i.test(value)) {
          return 'Snippet must contain at least one <script> or <noscript> tag'
        }

        if (value.length > MAX_SNIPPET_LENGTH) {
          return 'Snippet is too large (max 50 000 characters)'
        }

        return true
      },
      admin: {
        language: 'html',
        description: l(
          'Paste complete snippets from your analytics or ad provider. Supported: <script> tags (inline code and external src; data-* attributes are kept) and <noscript> fallbacks such as tracking pixels, e.g. <noscript><img src="…" width="1" height="1" alt="" /></noscript>. Any other markup is ignored. <noscript> blocks are always output at the end of <body>, regardless of the placement below. Add async or defer to external scripts so they do not block page rendering.',
          'Вставьте готовые сниппеты от сервиса аналитики или рекламы. Поддерживаются теги <script> (встроенный код и внешний src; атрибуты data-* сохраняются) и запасные <noscript>, например пиксели: <noscript><img src="…" width="1" height="1" alt="" /></noscript>. Остальная разметка игнорируется. Блоки <noscript> всегда выводятся в конце <body>, независимо от размещения ниже. Добавляйте async или defer к внешним скриптам, чтобы они не задерживали отрисовку страницы.',
        ),
        condition: (_, siblingData) => Boolean(siblingData?.enableCustomScripts),
      },
    },
    {
      name: 'customJavaScriptPlacement',
      type: 'radio',
      label: l('Script Placement', 'Размещение скрипта'),
      defaultValue: 'body',
      options: [
        {
          label: l('Head', 'В <head>'),
          value: 'head',
        },
        {
          label: l('Before </body>', 'Перед </body>'),
          value: 'body',
        },
      ],
      admin: {
        layout: 'horizontal',
        description: l(
          'Where <script> tags are inserted. <noscript> blocks (pixels) are always placed at the end of <body>.',
          'Куда вставляются теги <script>. Блоки <noscript> (пиксели) всегда размещаются в конце <body>.',
        ),
        condition: (_, siblingData) => Boolean(siblingData?.enableCustomScripts),
      },
    },
    categoryField(
      'customScriptsCategory',
      l('Custom JavaScript Consent', 'Согласие для Custom JavaScript'),
      'enableCustomScripts',
    ),
    {
      type: 'collapsible',
      label: l('UTM Tracking', 'UTM-метки'),
      admin: {
        initCollapsed: false,
      },
      fields: [
        {
          name: 'enableUTM',
          type: 'checkbox',
          label: l('Enable UTM Tracking', 'Включить UTM-метки'),
          defaultValue: false,
          admin: {
            description: l(
              'Stores UTM parameters (utm_source, utm_medium, utm_campaign, utm_term, utm_content) and advertising click IDs (gclid, yclid, fbclid, msclkid) in one browser cookie, utm_first_touch: the first tracked source. It is written once and later visits do not overwrite it.',
              'Сохраняет UTM-параметры (utm_source, utm_medium, utm_campaign, utm_term, utm_content) и рекламные идентификаторы кликов (gclid, yclid, fbclid, msclkid) в одном cookie браузера, utm_first_touch: первый отслеженный источник. Cookie пишется один раз, последующие визиты его не перезаписывают.',
            ),
          },
        },
        categoryField('utmCategory', l('UTM Consent', 'Согласие для UTM'), 'enableUTM', 'none'),
        {
          name: 'cookieLifetime',
          type: 'number',
          label: l('Cookie Lifetime (days)', 'Срок хранения cookie (дни)'),
          defaultValue: 60,
          min: 1,
          max: 365,
          validate: validateCookieLifetime,
          admin: {
            width: '20%',
            description: l(
              'How long UTM attribution cookies are stored in the visitor’s browser. Enter a value from 1 to 365 days.',
              'Как долго cookie с UTM-атрибуцией хранятся в браузере посетителя. Значение от 1 до 365 дней.',
            ),
            condition: (_, siblingData) => Boolean(siblingData?.enableUTM),
          },
        },
      ],
    },
  ],
})
