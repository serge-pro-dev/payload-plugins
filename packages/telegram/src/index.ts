import { resolveDeliveryMode, withTask } from '@serge-pro-dev/payload-plugins-shared/delivery'
import { enabledField } from '@serge-pro-dev/payload-plugins-shared/enabled'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { Field, Plugin } from 'payload'

import { createSendTelegramNotification, createTelegramTask } from './sendTelegram.js'
import type { TelegramPluginOptions } from './types.js'

export type { TelegramPluginOptions } from './types.js'
export { getTelegramUTM, type TelegramUTMMode } from './utm.js'

const canManage = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)

// An unnamed group only adds the heading and styling: the data (and DB tables)
// stay under the same `telegram` array name.
const telegramField: Field = {
  type: 'group',
  label: l('Telegram', 'Telegram'),
  admin: {
    description: l(
      'Send Telegram messages when the form is submitted.',
      'Отправляет сообщения в Telegram при отправке формы.',
    ),
    hideGutter: true,
  },
  fields: [
    {
      name: 'telegram',
      type: 'array',
      label: false,
      labels: {
        singular: l('Telegram Notification', 'Уведомление Telegram'),
        plural: l('Telegram Notifications', 'Уведомления Telegram'),
      },
      access: {
        read: canManage,
        update: canManage,
      },
      fields: [
        enabledField({
          name: 'enabled',
          description: l(
            'Turn off to pause this notification without deleting its settings.',
            'Выключите, чтобы приостановить это уведомление, не удаляя его настройки.',
          ),
        }),
        {
          type: 'row',
          fields: [
            {
              name: 'botToken',
              type: 'text',
              label: l('Telegram Bot Token', 'Токен Telegram-бота'),
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'chatId',
              type: 'text',
              label: l('Telegram Chat ID', 'ID чата Telegram'),
              required: true,
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'message',
          type: 'textarea',
          label: l('Message', 'Сообщение'),
          required: true,
          defaultValue: 'Новая заявка\n\n{{*:table}}',
          admin: {
            description: l(
              'Use {{fieldName}} for a form value, {{*}} for all answers, or {{*:table}} for a formatted list. UTM placeholders such as {{utm.source}} work when “Send UTM” is on; without them a UTM block is appended automatically.',
              'Используйте {{fieldName}} для значения поля формы, {{*}} для всех ответов или {{*:table}} для списка. UTM-плейсхолдеры, например {{utm.source}}, работают при включённой опции «Отправлять UTM»; без них блок UTM добавляется автоматически.',
            ),
          },
        },
        {
          name: 'includeUTM',
          type: 'checkbox',
          label: l('Send UTM', 'Отправлять UTM'),
          defaultValue: false,
          admin: {
            description: l(
              'Adds UTM data from the visitor’s attribution cookies. Requires the UTM cookie writer on the site (<UtmTracker /> or the Analytics plugin).',
              'Добавляет UTM-данные из cookie атрибуции посетителя. Нужен скрипт записи UTM на сайте (<UtmTracker /> или плагин Analytics).',
            ),
          },
        },
        {
          name: 'utmAttribution',
          type: 'radio',
          label: l('UTM Attribution', 'Атрибуция UTM'),
          defaultValue: 'first_touch',
          options: [
            { label: l('First Touch', 'Первое касание'), value: 'first_touch' },
            { label: l('Last Touch', 'Последнее касание'), value: 'last_touch' },
            { label: l('Both', 'Оба'), value: 'both' },
          ],
          admin: {
            layout: 'horizontal',
            description: l(
              'Placeholders: {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}, click IDs {{utm.gclid}}, {{utm.yclid}}, {{utm.fbclid}}, {{utm.msclkid}}. With “Both” use {{utm.first.source}} and {{utm.last.source}}.',
              'Плейсхолдеры: {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}, идентификаторы кликов {{utm.gclid}}, {{utm.yclid}}, {{utm.fbclid}}, {{utm.msclkid}}. При «Оба» используйте {{utm.first.source}} и {{utm.last.source}}.',
            ),
            condition: (_, siblingData) => siblingData?.includeUTM === true,
          },
        },
      ],
    },
  ],
}

/**
 * Adds a "Telegram" block to the forms of the form builder plugin and sends the
 * messages when a submission is created. Register it after formBuilderPlugin.
 */
export const telegramPlugin =
  (options: TelegramPluginOptions = {}): Plugin =>
  (incomingConfig) => {
    const delivery = resolveDeliveryMode(options.delivery)
    // In queue mode the notification task is registered in Payload Jobs.
    const config =
      delivery === 'queue' ? withTask(incomingConfig, createTelegramTask(options)) : incomingConfig

    const collections = (config.collections || []).map((collection) => {
      if (collection.slug === 'forms') {
        const fields = [...collection.fields]

        const emailsIndex = fields.findIndex((field) => 'name' in field && field.name === 'emails')

        fields.splice(emailsIndex >= 0 ? emailsIndex + 1 : fields.length, 0, telegramField)

        return {
          ...collection,
          fields,
        }
      }

      if (collection.slug === 'form-submissions') {
        return {
          ...collection,
          hooks: {
            ...collection.hooks,
            afterChange: [
              ...(collection.hooks?.afterChange || []),
              createSendTelegramNotification(options),
            ],
          },
        }
      }

      return collection
    })

    return {
      ...config,
      collections,
    }
  }
