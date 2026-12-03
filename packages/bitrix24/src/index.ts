import { resolveDeliveryMode, withTask } from '@serge-pro-dev/payload-plugins-shared/delivery'
import { enabledField } from '@serge-pro-dev/payload-plugins-shared/enabled'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { Field, Plugin } from 'payload'

import { createGetBitrix24Fields } from './getBitrix24Fields.js'
import { createBitrix24Task, createSendBitrix24Lead } from './sendBitrix24Lead.js'
import type { Bitrix24PluginOptions } from './types.js'

export type { Bitrix24PluginOptions } from './types.js'
export { Bitrix24ConfigError, isAllowedBitrix24Host, parseBitrix24Webhook } from './allowedHosts.js'

const canManage = ({ req }: { req: { user?: unknown } }) => Boolean(req.user)

const access = { read: canManage, update: canManage }

// Resolved by Payload through the import map (pnpm payload generate:importmap).
const FIELD_SELECT_COMPONENT = '@serge-pro-dev/payload-plugin-bitrix24/client#Bitrix24FieldSelect'

const bitrix24Fields: Field[] = [
  {
    type: 'group',
    label: l('Bitrix24', 'Bitrix24'),
    admin: {
      description: l(
        'Connect this form to Bitrix24 CRM. New submissions will be sent automatically.',
        'Подключает эту форму к CRM Bitrix24. Новые заявки отправляются автоматически.',
      ),
      hideGutter: true,
    },
    fields: [
      {
        // One integration per form: the array gives the same "+ Add" experience as Telegram.
        name: 'bitrix24',
        type: 'array',
        label: false,
        labels: {
          singular: l('Bitrix24 Integration', 'Интеграция Bitrix24'),
          plural: l('Bitrix24 Integrations', 'Интеграции Bitrix24'),
        },
        maxRows: 1,
        access,
        fields: [
          enabledField({
            name: 'bitrix24Enabled',
            description: l(
              'Turn off to pause sending to Bitrix24 without deleting the settings below.',
              'Выключите, чтобы приостановить отправку в Bitrix24, не удаляя настройки ниже.',
            ),
            access,
          }),
          {
            name: 'bitrix24WebhookUrl',
            type: 'text',
            label: l('Bitrix24 Webhook URL', 'URL вебхука Bitrix24'),
            required: true,
            admin: {
              description: l(
                'Enter the incoming webhook URL from your Bitrix24 portal. The webhook needs the CRM permission.',
                'Укажите URL входящего вебхука вашего портала Bitrix24. У вебхука должно быть право CRM.',
              ),
            },
            access,
          },
          {
            name: 'bitrix24EntityType',
            type: 'radio',
            label: l('CRM Entity Type', 'Тип сущности CRM'),
            defaultValue: 'lead',
            options: [
              { label: l('Lead', 'Лид'), value: 'lead' },
              { label: l('Deal', 'Сделка'), value: 'deal' },
            ],
            admin: {
              layout: 'horizontal',
              description: l(
                'Choose which CRM entity should be created for each submission.',
                'Выберите, какая сущность CRM создаётся для каждой заявки.',
              ),
            },
            access,
          },
          {
            name: 'bitrix24AutoMapFields',
            type: 'checkbox',
            label: l('Automatically map standard fields', 'Автоматически сопоставлять стандартные поля'),
            defaultValue: true,
            admin: {
              description: l(
                'Automatically map fields named name, firstName, lastName, email, phone, company and website to their corresponding Bitrix24 fields.',
                'Автоматически сопоставляет поля name, firstName, lastName, email, phone, company и website с соответствующими полями Bitrix24.',
              ),
            },
            access,
          },
          {
            name: 'bitrix24SendUTM',
            type: 'checkbox',
            label: l('Send UTM', 'Отправлять UTM'),
            defaultValue: false,
            admin: {
              description: l(
                'Send UTM attribution data to the standard UTM fields in Bitrix24.',
                'Отправляет данные UTM-атрибуции в стандартные UTM-поля Bitrix24.',
              ),
            },
            access,
          },
          {
            name: 'bitrix24UTMAttribution',
            type: 'radio',
            label: l('UTM Attribution', 'Атрибуция UTM'),
            defaultValue: 'first_touch',
            options: [
              { label: l('First Touch', 'Первое касание'), value: 'first_touch' },
              { label: l('Last Touch', 'Последнее касание'), value: 'last_touch' },
            ],
            admin: {
              layout: 'horizontal',
              condition: (_, siblingData) => siblingData?.bitrix24SendUTM === true,
            },
            access,
          },
          {
            name: 'bitrix24FieldMappings',
            type: 'array',
            label: l('Additional Settings', 'Дополнительные настройки'),
            admin: {
              initCollapsed: true,
              description: l(
                'Custom Field Mapping — manually map form fields to Bitrix24 CRM field codes. Unmapped submission values will be added to the CRM comments.',
                'Свои соответствия полей — вручную сопоставьте поля формы с кодами полей CRM Bitrix24. Несопоставленные значения заявки попадут в комментарий CRM.',
              ),
            },
            fields: [
              {
                type: 'row',
                fields: [
                  {
                    name: 'payloadField',
                    type: 'text',
                    label: l('Form Field Name', 'Имя поля формы'),
                    required: true,
                    admin: {
                      width: '50%',
                      description: l(
                        'The system name of the field in your form, for example: budget.',
                        'Системное имя поля в вашей форме, например: budget.',
                      ),
                    },
                  },
                  {
                    name: 'bitrix24Field',
                    type: 'text',
                    label: l('Bitrix24 Field', 'Поле Bitrix24'),
                    required: true,
                    admin: {
                      width: '50%',
                      components: {
                        Field: FIELD_SELECT_COMPONENT,
                      },
                    },
                  },
                ],
              },
            ],
            access,
          },
        ],
      },
    ],
  },
]

/**
 * Adds a "Bitrix24" block to the forms of the form builder plugin and sends
 * submissions to Bitrix24 CRM. Register it after formBuilderPlugin.
 */
export const bitrix24Plugin =
  (options: Bitrix24PluginOptions = {}): Plugin =>
  (incomingConfig) => {
    const delivery = resolveDeliveryMode(options.delivery)
    // In queue mode the delivery task is registered in Payload Jobs.
    const config =
      delivery === 'queue' ? withTask(incomingConfig, createBitrix24Task(options)) : incomingConfig

    const collections = (config.collections || []).map((collection) => {
      if (collection.slug === 'forms') {
        const fields = [...collection.fields]

        // Place the block after Telegram's: the `telegram` field itself or the
        // group that wraps it. No import from the Telegram plugin needed.
        const telegramIndex = fields.findIndex(
          (field) =>
            ('name' in field && field.name === 'telegram') ||
            (field.type === 'group' &&
              field.fields.some((child) => 'name' in child && child.name === 'telegram')),
        )

        fields.splice(telegramIndex >= 0 ? telegramIndex + 1 : fields.length, 0, ...bitrix24Fields)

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
              createSendBitrix24Lead(options),
            ],
          },
        }
      }

      return collection
    })

    return {
      ...config,
      collections,
      endpoints: [
        ...(config.endpoints || []),
        {
          path: '/bitrix24/fields',
          method: 'post',
          handler: createGetBitrix24Fields(options),
        },
      ],
    }
  }
