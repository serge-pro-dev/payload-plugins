import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import {
  deliveryDetailFields,
  deliveryGroupHooks,
} from '@serge-pro-dev/payload-plugins-shared/order-delivery'
import type { GroupField } from 'payload'

/**
 * Field for the orders collection: the delivery the buyer chose. Filled by the payment
 * adapter; `amount` is in minor units and is already part of the order amount.
 *
 * The manager sees the method, the cost, the wanted date and the comment of the buyer. The code
 * of the method is saved too, but hidden: it is for the system, not for people. The adapters hand
 * the date and the comment over as `details`; a hook turns them into the fields.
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
    hooks: deliveryGroupHooks,
    fields: [
      { name: 'methodID', type: 'text', label: l('Code', 'Код'), admin: { hidden: true } },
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
      ...deliveryDetailFields(),
    ],
    ...overrides,
  }) as GroupField
