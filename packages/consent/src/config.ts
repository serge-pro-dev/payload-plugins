import {
  CONSENT_CACHE_TAG,
  CONSENT_GLOBAL_SLUG,
  CONSENT_MODES,
  CONSENT_POSITIONS,
  CONSENT_TEXT_FIELDS,
  DEFAULT_TEXTS,
  type ConsentLanguage,
} from '@serge-pro-dev/payload-plugins-shared/consent'
import { ANALYTICS_GROUP, l, type Localized } from '@serge-pro-dev/payload-plugins-shared/i18n'
import { revalidateTag } from 'next/cache.js'
import type { Field, GlobalAfterChangeHook, GlobalConfig } from 'payload'

const revalidateConsent: GlobalAfterChangeHook = ({ doc, req: { context, payload } }) => {
  if (!context.disableRevalidate) {
    payload.logger.info('Revalidating consent settings')

    revalidateTag(CONSENT_CACHE_TAG, 'max')
  }

  return doc
}

const MODE_LABELS: Record<(typeof CONSENT_MODES)[number], Localized> = {
  off: l('Off', 'Выключено'),
  notice: l('Notice', 'Уведомление'),
  optin: l('Opt-in', 'Только с согласия'),
}

const POSITION_LABELS: Record<(typeof CONSENT_POSITIONS)[number], Localized> = {
  bottom: l('Bottom card', 'Снизу по центру'),
  'bottom-left': l('Bottom left', 'Снизу слева'),
  'bottom-right': l('Bottom right', 'Снизу справа'),
}

export const createConsentGlobal = ({
  defaultLanguage = 'ru',
}: {
  defaultLanguage?: ConsentLanguage
} = {}): GlobalConfig => {
  const defaults = DEFAULT_TEXTS[defaultLanguage] ?? DEFAULT_TEXTS.ru

  const textFields: Field[] = CONSENT_TEXT_FIELDS.map((item) => ({
    name: item.key,
    type: 'multiline' in item ? 'textarea' : 'text',
    label: item.label,
    defaultValue: defaults[item.key],
  })) as Field[]

  return {
    slug: CONSENT_GLOBAL_SLUG,
    label: l('Consent Settings', 'Настройки согласия'),
    admin: { group: ANALYTICS_GROUP },
    hooks: { afterChange: [revalidateConsent] },
    access: {
      // The site reads these settings; they contain no secrets.
      read: () => true,
      update: ({ req }) => Boolean(req.user),
    },
    fields: [
      {
        type: 'row',
        fields: [
          {
            name: 'mode',
            type: 'radio',
            label: l('Mode', 'Режим'),
            defaultValue: 'off',
            options: CONSENT_MODES.map((value) => ({ label: MODE_LABELS[value], value })),
            admin: {
              layout: 'horizontal',
              width: '60%',
              description: l(
                'Off: no banner, nothing is blocked. Notice: scripts run at once, the visitor can decline. Opt-in: optional scripts wait for the visitor’s agreement.',
                'Выключено: баннера нет, ничего не блокируется. Уведомление: скрипты работают сразу, посетитель может отказаться. Только с согласия: необязательные скрипты ждут согласия посетителя.',
              ),
            },
          },
          {
            name: 'version',
            type: 'number',
            label: l('Consent version', 'Версия согласия'),
            defaultValue: 1,
            min: 1,
            required: true,
            admin: {
              width: '40%',
              step: 1,
              description: l(
                'Raise it to ask every visitor again, for example after changing the policy.',
                'Увеличьте, чтобы спросить всех посетителей заново, например после изменения политики.',
              ),
            },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'policyUrl',
            type: 'text',
            label: l('Policy link', 'Ссылка на политику'),
            admin: {
              width: '50%',
              description: l(
                'Page with your cookie policy, for example /cookie-policy. Empty: no link.',
                'Страница с политикой cookie, например /cookie-policy. Пусто: ссылки нет.',
              ),
            },
          },
          {
            name: 'position',
            type: 'select',
            label: l('Position', 'Положение'),
            defaultValue: 'bottom',
            options: CONSENT_POSITIONS.map((value) => ({ label: POSITION_LABELS[value], value })),
            admin: { width: '50%' },
          },
        ],
      },
      {
        name: 'cookieLifetime',
        type: 'number',
        label: l('Choice lifetime (days)', 'Срок хранения выбора (дни)'),
        defaultValue: 180,
        min: 1,
        max: 365,
        admin: {
          width: '30%',
          step: 1,
          description: l(
            'How long the visitor’s choice is remembered.',
            'Как долго запоминается выбор посетителя.',
          ),
        },
      },
      {
        name: 'compact',
        type: 'checkbox',
        label: l('Compact mode', 'Компактный режим'),
        defaultValue: false,
        admin: {
          description: l(
            'A minimal one-line banner instead of the full card. Uses the “Compact banner” texts.',
            'Минималистичный баннер в одну строку вместо полной карточки. Используются тексты «Компактный баннер».',
          ),
        },
      },
      {
        name: 'showRejectButton',
        type: 'checkbox',
        label: l('Show reject button', 'Показывать кнопку «Отклонить»'),
        defaultValue: true,
      },
      {
        name: 'showManageButton',
        type: 'checkbox',
        label: l('Show manage button', 'Показывать кнопку «Настроить»'),
        defaultValue: true,
        admin: {
          description: l(
            'Hides the “Manage” button of the banner. Visitors can still open the settings from a <ConsentSettingsLink> in the footer.',
            'Скрывает кнопку «Настроить» в баннере. Настройки всё равно открываются через <ConsentSettingsLink> в футере.',
          ),
        },
      },
      {
        name: 'googleConsentMode',
        type: 'checkbox',
        label: l('Send Google Consent Mode v2', 'Отправлять Google Consent Mode v2'),
        defaultValue: true,
        admin: {
          description: l(
            'Tells Google tags what is allowed. Opt-in starts with everything denied, Notice with everything granted.',
            'Сообщает тегам Google, что разрешено. «Только с согласия» стартует с запретом всего, «Уведомление» — с разрешением всего.',
          ),
        },
      },
      {
        type: 'collapsible',
        label: l('Texts', 'Тексты'),
        admin: { initCollapsed: true },
        fields: [
          {
            name: 'texts',
            type: 'group',
            label: false,
            fields: textFields,
          },
        ],
      },
    ],
  }
}
