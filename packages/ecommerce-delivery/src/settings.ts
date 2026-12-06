import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { GlobalConfig } from 'payload'

import { parseCountries } from './quote.js'

export const DEFAULT_SLUG = 'delivery-settings'

type SettingsAccess = Pick<NonNullable<GlobalConfig['access']>, 'read' | 'update'>

type DeliverySettingsArgs = {
  /**
   * Who can open and edit the settings. Required on purpose: customers are users too,
   * so a "logged in" check is not enough. Pass your admin-only access function.
   */
  access: SettingsAccess
  slug?: string
  group?: string
}

const validateID = (value: unknown) =>
  (typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value.trim())) ||
  'Latin letters, digits, "-" and "_" only'

const validateCountries = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (typeof value === 'string' && parseCountries(value).every((code) => /^[A-Z]{2}$/.test(code))) ||
  'Two-letter country codes separated by commas, for example: RU, BY, KZ'

/**
 * Global with the delivery methods of the shop, edited in the admin panel.
 * Leave the list empty (or disable every method) and the shop works without delivery.
 */
export const deliverySettingsGlobal = ({
  access,
  group = 'Ecommerce',
  slug = DEFAULT_SLUG,
}: DeliverySettingsArgs): GlobalConfig => ({
  slug,
  access,
  admin: { group },
  label: l('Delivery', 'Доставка'),
  fields: [
    {
      name: 'methods',
      type: 'array',
      label: l('Delivery methods', 'Способы доставки'),
      labels: {
        singular: l('Delivery method', 'Способ доставки'),
        plural: l('Delivery methods', 'Способы доставки'),
      },
      admin: {
        description: l(
          'The buyer chooses one at checkout. With no active methods the shop works without delivery. Prices are in the shop currency (for example rubles).',
          'Покупатель выбирает один из них при оформлении заказа. Если активных способов нет, магазин работает без доставки. Цены указываются в валюте магазина (например, в рублях).',
        ),
        initCollapsed: true,
      },
      fields: [
        {
          name: 'enabled',
          type: 'checkbox',
          defaultValue: true,
          label: l('Active', 'Активен'),
        },
        {
          name: 'title',
          type: 'text',
          required: true,
          label: l('Title', 'Название'),
        },
        {
          name: 'id',
          type: 'text',
          required: true,
          label: l('Code', 'Код'),
          validate: validateID as never,
          admin: {
            description: l(
              'Unique code, for example "courier" or "pickup". Saved in the order, do not change it afterwards.',
              'Уникальный код, например «courier» или «pickup». Сохраняется в заказе, потом не меняйте.',
            ),
          },
        },
        {
          name: 'description',
          type: 'textarea',
          label: l('Description', 'Описание'),
          admin: {
            description: l(
              'Shown to the buyer, for example the delivery time or the pickup address.',
              'Показывается покупателю: например, срок доставки или адрес пункта самовывоза.',
            ),
          },
        },
        {
          type: 'row',
          fields: [
            {
              name: 'price',
              type: 'number',
              required: true,
              min: 0,
              defaultValue: 0,
              label: l('Price', 'Стоимость'),
              admin: { width: '50%' },
            },
            {
              name: 'freeFrom',
              type: 'number',
              min: 0,
              label: l('Free from the order amount', 'Бесплатно от суммы заказа'),
              admin: {
                width: '50%',
                description: l(
                  'Goods total at which the delivery becomes free. Empty means never free.',
                  'Сумма товаров, с которой доставка бесплатна. Пусто — всегда платная.',
                ),
              },
            },
          ],
        },
        {
          name: 'countries',
          type: 'text',
          label: l('Countries', 'Страны'),
          validate: validateCountries as never,
          admin: {
            placeholder: 'RU, BY, KZ',
            description: l(
              'Country codes separated by commas (RU, BY, KZ). Empty means every country.',
              'Коды стран через запятую (RU, BY, KZ). Пусто — во все страны.',
            ),
          },
        },
      ],
    },
  ],
})
