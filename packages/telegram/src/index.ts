import { asFieldAccess } from '@serge-pro-dev/payload-plugins-shared/access'
import { resolveDeliveryMode, withTask } from '@serge-pro-dev/payload-plugins-shared/delivery'
import { enabledField } from '@serge-pro-dev/payload-plugins-shared/enabled'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import { SETTINGS_SLUG, withSettingsTab } from '@serge-pro-dev/payload-plugins-shared/settings'
import type { Config, Field, FieldAccess, Plugin } from 'payload'

import {
  createSendTelegramOrder,
  createTelegramOrderTask,
  telegramOrdersTab,
} from './orders.js'
import { createSendTelegramNotification, createTelegramTask } from './sendTelegram.js'
import type { TelegramPluginOptions } from './types.js'

export { buildOrderMessage, DEFAULT_ORDER_MESSAGE } from './orders.js'
export type { TelegramPluginOptions } from './types.js'
export { getTelegramUTM } from './utm.js'

type FieldAccessPair = { read: FieldAccess; update: FieldAccess }

// An unnamed group only adds the heading and styling: the data (and DB tables)
// stay under the same `telegram` array name.
const telegramField = (access: FieldAccessPair): Field => ({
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
      access,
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
              'Adds the UTM data of the visitor’s first campaign visit. Placeholders: {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}, click IDs {{utm.gclid}}, {{utm.yclid}}, {{utm.fbclid}}, {{utm.msclkid}}. Requires the UTM cookie writer on the site (<UtmTracker /> or the Analytics plugin).',
              'Добавляет UTM-данные первого перехода посетителя. Плейсхолдеры: {{utm.source}}, {{utm.medium}}, {{utm.campaign}}, {{utm.term}}, {{utm.content}}, {{utm.landing_page}}, {{utm.referrer}}, идентификаторы кликов {{utm.gclid}}, {{utm.yclid}}, {{utm.fbclid}}, {{utm.msclkid}}. Нужен скрипт записи UTM на сайте (<UtmTracker /> или плагин Analytics).',
            ),
          },
        },
      ],
    },
  ],
})

/** The orders collection to notify about: nothing when it is turned off or does not exist. */
const resolveOrdersSlug = (options: TelegramPluginOptions, config: Config): string | undefined => {
  if (options.ordersSlug === false) return undefined

  const slug = options.ordersSlug ?? 'orders'

  return (config.collections || []).some((collection) => collection.slug === slug)
    ? slug
    : undefined
}

/**
 * Adds a "Telegram" block to the forms of the form builder plugin and sends the messages when
 * a submission is created. With the ecommerce plugin it also sends a message about every new
 * order (settings: the tab "Telegram: orders" of the shop settings, added by this plugin).
 *
 * Register it after formBuilderPlugin and ecommercePlugin.
 *
 *   telegramPlugin({ access: { read: isAdmin, update: isAdmin } })
 */
export const telegramPlugin =
  (options: TelegramPluginOptions): Plugin =>
  (incomingConfig) => {
    const delivery = resolveDeliveryMode(options.delivery)
    const ordersSlug = resolveOrdersSlug(options, incomingConfig)
    const settingsSlug = options.settingsSlug ?? SETTINGS_SLUG

    // In queue mode the notification tasks are registered in Payload Jobs.
    let config = incomingConfig

    if (delivery === 'queue') {
      config = withTask(config, createTelegramTask(options))

      if (ordersSlug) {
        config = withTask(config, createTelegramOrderTask(options, ordersSlug, settingsSlug))
      }
    }

    const fieldAccess: FieldAccessPair = {
      read: asFieldAccess(options.access.read),
      update: asFieldAccess(options.access.update),
    }

    // The settings of the order messages are a tab of the shared "Settings" global.
    if (ordersSlug) {
      config = withSettingsTab(config, telegramOrdersTab(fieldAccess), {
        access: options.access,
        group: options.settingsGroup,
        slug: settingsSlug,
      })
    }

    const collections = (config.collections || []).map((collection) => {
      if (collection.slug === 'forms') {
        const fields = [...collection.fields]

        const emailsIndex = fields.findIndex((field) => 'name' in field && field.name === 'emails')

        fields.splice(emailsIndex >= 0 ? emailsIndex + 1 : fields.length, 0, telegramField(fieldAccess))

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

      if (ordersSlug && collection.slug === ordersSlug) {
        return {
          ...collection,
          hooks: {
            ...collection.hooks,
            afterChange: [
              ...(collection.hooks?.afterChange || []),
              createSendTelegramOrder(options, ordersSlug, settingsSlug),
            ],
          },
        }
      }

      return collection
    })

    return { ...config, collections }
  }
