import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { Field } from 'payload'

import { isRealCode, parseCountries, slugifyCode, uniqueCode } from './quote.js'

// The code is hidden and made from the title, so an empty one is fine here: the server fills it
// in before the data is saved.
const validateID = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value.trim())) ||
  'Latin letters, digits, "-" and "_" only'

const codesOf = (methods: unknown): string[] =>
  (Array.isArray(methods) ? methods : [])
    .map((method) => (method as { id?: unknown } | null)?.id)
    .filter((id): id is string => typeof id === 'string' && id !== '')

/**
 * Makes the code of a new method from its title ("Курьером" -> "kurerom"). A code that is there
 * is never changed: it is saved in the orders, so renaming a method must not touch it. The id
 * that the admin panel makes up for a new row is not a code: it is replaced.
 */
const fillCode = ({
  data,
  siblingData,
  value,
}: {
  data?: { methods?: unknown }
  siblingData?: { title?: unknown }
  value?: unknown
}) => {
  if (isRealCode(value)) return value

  const title = typeof siblingData?.title === 'string' ? siblingData.title : ''

  return uniqueCode(slugifyCode(title), codesOf(data?.methods))
}

const validateMethods = (value: unknown) => {
  const codes = codesOf(value)

  return new Set(codes).size === codes.length || 'Every delivery method needs its own code'
}

const validateCountries = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (typeof value === 'string' && parseCountries(value).every((code) => /^[A-Z]{2}$/.test(code))) ||
  'Two-letter country codes separated by commas, for example: RU, BY, KZ'

/**
 * The fields of the delivery methods of the shop, edited in the admin panel. `deliveryPlugin`
 * puts them in the tab "Delivery" of the settings; they can also be put in a tab of your own.
 * Leave the list empty (or disable every method) and the shop works without delivery.
 *
 * The heading "Delivery methods" is an unnamed group: it only gives the heading its look (the
 * same as the other groups of the settings) and does not change where the data is saved. The
 * list is saved as `methods` at the top level of the settings global.
 */
export const deliveryFields = (): Field[] => [
  {
    type: 'group',
    label: l('Delivery methods', 'Способы доставки'),
    admin: {
      description: l(
        'Create the delivery methods you need. With no active methods the shop works without delivery.',
        'Создайте нужный способ доставки. Если активных способов нет, магазин работает без доставки.',
      ),
    },
    fields: [
      {
        name: 'methods',
        type: 'array',
        label: false,
        labels: {
          singular: l('Delivery method', 'Способ доставки'),
          plural: l('Delivery methods', 'Способы доставки'),
        },
        validate: validateMethods as never,
        admin: { initCollapsed: true },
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
            // The technical code: saved in the order, not needed by the manager. It is hidden and
            // made from the title when the method is added; it never changes afterwards.
            name: 'id',
            type: 'text',
            label: l('Code', 'Код'),
            validate: validateID as never,
            hooks: { beforeValidate: [fillCode as never] },
            admin: { hidden: true },
          },
          {
            name: 'description',
            type: 'textarea',
            label: l('Description', 'Описание'),
            admin: {
              description: l(
                'A description for the buyer, for example the delivery time or the pickup address.',
                'Описание для покупателя: например, срок доставки или адрес пункта самовывоза.',
              ),
            },
          },
          {
            type: 'row',
            fields: [
              {
                name: 'askAddress',
                type: 'checkbox',
                defaultValue: true,
                label: l('Show delivery address', 'Показывать адрес доставки'),
                admin: { width: '50%' },
              },
              {
                name: 'askDate',
                type: 'checkbox',
                defaultValue: false,
                label: l('Ask for the delivery date', 'Спрашивать дату доставки'),
                admin: { width: '50%' },
              },
            ],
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
  },
]
