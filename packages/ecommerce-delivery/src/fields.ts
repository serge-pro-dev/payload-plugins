import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { GroupField } from 'payload'

/**
 * Field for the orders collection: the delivery the buyer chose. Filled by the payment
 * adapter; `amount` is in minor units and is already part of the order amount.
 *
 *   ordersCollectionOverride: ({ defaultCollection }) => ({
 *     ...defaultCollection,
 *     fields: [...defaultCollection.fields, deliveryOrderField()],
 *   })
 */
export const deliveryOrderField = (overrides: Partial<GroupField> = {}): GroupField =>
  ({
    name: 'delivery',
    type: 'group',
    label: l('Delivery', 'Доставка'),
    fields: [
      { name: 'methodID', type: 'text', label: l('Code', 'Код') },
      { name: 'title', type: 'text', label: l('Method', 'Способ') },
      {
        name: 'amount',
        type: 'number',
        label: l('Cost (minor units)', 'Стоимость (в копейках)'),
        admin: {
          description: l(
            'Already included in the order amount.',
            'Уже входит в сумму заказа.',
          ),
        },
      },
      { name: 'details', type: 'json', label: l('Details', 'Подробности') },
    ],
    ...overrides,
  }) as GroupField
