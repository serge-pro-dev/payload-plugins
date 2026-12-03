import type { ConsentLanguage } from '@serge-pro-dev/payload-plugins-shared/consent'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { Block } from 'payload'

import {
  PERSONAL_DATA_BLOCK_SLUG,
  PERSONAL_DATA_DEFAULTS,
  PERSONAL_DATA_FIELD_NAME,
  type PersonalDataTexts,
} from './personalDataShared.js'

/** The "Personal data consent" field type of the form builder. */
export const createPersonalDataBlock = (
  language: ConsentLanguage = 'ru',
  overrides: Partial<PersonalDataTexts> = {},
): Block => {
  const defaults = { ...(PERSONAL_DATA_DEFAULTS[language] ?? PERSONAL_DATA_DEFAULTS.ru), ...overrides }

  return {
    slug: PERSONAL_DATA_BLOCK_SLUG,
    labels: {
      singular: l('Personal data consent', 'Согласие на обработку персональных данных'),
      plural: l('Personal data consents', 'Согласия на обработку персональных данных'),
    },
    fields: [
      {
        name: 'name',
        type: 'text',
        label: l('Name', 'Имя'),
        required: true,
        defaultValue: PERSONAL_DATA_FIELD_NAME,
        admin: { hidden: true },
      },
      {
        name: 'text',
        type: 'textarea',
        label: l('Consent text', 'Текст согласия'),
        required: true,
        defaultValue: defaults.text,
        admin: {
          description: l(
            'Shown next to the checkbox. The visitor cannot send the form without ticking it.',
            'Показывается рядом с чекбоксом. Без галочки посетитель не сможет отправить форму.',
          ),
        },
      },
      {
        type: 'row',
        fields: [
          {
            name: 'linkLabel',
            type: 'text',
            label: l('Link text', 'Текст ссылки'),
            defaultValue: defaults.linkLabel,
            admin: { width: '50%' },
          },
          {
            name: 'linkUrl',
            type: 'text',
            label: l('Link URL', 'URL ссылки'),
            defaultValue: defaults.linkUrl,
            admin: {
              width: '50%',
              description: l(
                'Page with the consent text or privacy policy. Empty: no link.',
                'Страница с текстом согласия или политикой конфиденциальности. Пусто: ссылки нет.',
              ),
            },
          },
        ],
      },
      {
        name: 'errorMessage',
        type: 'text',
        label: l('Error message', 'Сообщение об ошибке'),
        defaultValue: defaults.errorMessage,
      },
    ],
  }
}
