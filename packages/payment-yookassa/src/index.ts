import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import {
  deliveryDetailFields,
  deliveryGroupHooks,
} from '@serge-pro-dev/payload-plugins-shared/order-delivery'
import type { Field, GroupField, TaskConfig } from 'payload'

import { createYooKassaClient } from './api.js'
import { confirmOrder } from './confirm.js'
import { initiatePayment } from './initiate.js'
import { reconcileTask } from './reconcile.js'
import type { ReconcileOptions } from './reconcile.js'
import { statusEndpoint } from './status.js'
import type { ResolvedConfig, YooKassaAdapterProps } from './types.js'
import { webhooksEndpoint } from './webhooks.js'

export { formatAmount, parseAmount } from './amount.js'
export { cancellationMessage } from './messages.js'
export type { ReconcileOptions } from './reconcile.js'
export { VAT_CODE_OPTIONS, vatCodeField } from './fields.js'
export type { ReceiptOptions, TaxSystemCode } from './receipt.js'
export type { YooKassaSettingsPluginOptions } from './settings.js'
export {
  receiptFromSettings,
  receiptsTab,
  settingsToReceipt,
  yookassaSettingsPlugin,
} from './settings.js'
export type {
  DeliveryQuote,
  DeliveryResolver,
  ReceiptResolver,
  YooKassaAdapterProps,
} from './types.js'

const NAME = 'yookassa'

/**
 * YooKassa payment adapter for @payloadcms/plugin-ecommerce.
 *
 *   ecommercePlugin({ payments: { paymentMethods: [yookassaAdapter({ ... })] } })
 *
 * The buyer is redirected to the YooKassa payment page. The order is created by the
 * webhook (POST /api/payments/yookassa/webhooks) as soon as the payment succeeds, or by
 * the return page at `returnPath`, whichever comes first.
 */
export const yookassaAdapter = (props: YooKassaAdapterProps): PaymentAdapter =>
  createYooKassa(props).adapter

/**
 * The adapter plus the job that checks unpaid transactions. Both share one configuration:
 *
 *   const yookassa = createYooKassa({ ... })
 *   ecommercePlugin({ payments: { paymentMethods: [yookassa.adapter] } })
 *   buildConfig({ jobs: { tasks: [yookassa.reconcileTask()] } })
 */
export const createYooKassa = (
  props: YooKassaAdapterProps,
): {
  adapter: PaymentAdapter
  reconcileTask: (options?: Omit<ReconcileOptions, 'transactionsSlug'>) => TaskConfig<any>
} => {
  if (!props.shopId || !props.secretKey) {
    throw new Error('yookassaAdapter: shopId and secretKey are required')
  }

  if (!props.returnBaseUrl) throw new Error('yookassaAdapter: returnBaseUrl is required')

  const config: ResolvedConfig = {
    client: createYooKassaClient({
      shopId: props.shopId,
      secretKey: props.secretKey,
      timeoutMs: props.timeoutMs,
    }),
    returnBaseUrl: props.returnBaseUrl,
    returnPath: props.returnPath ?? '/checkout/confirm-order',
    receipt: props.receipt ?? false,
    delivery: props.delivery,
    vatCodeField: props.vatCodeField ?? 'vatCode',
    requirePhone: props.requirePhone ?? false,
    productsSlug: props.productsSlug ?? 'products',
    variantsSlug: props.variantsSlug ?? 'variants',
    ordersSlug: props.ordersSlug ?? 'orders',
    cartsSlug: props.cartsSlug ?? 'carts',
    currency: (props.currency ?? 'RUB').toUpperCase(),
    decimals: props.decimals ?? 2,
  }

  const baseFields: Field[] = [
    {
      type: 'row',
      fields: [
        {
          name: 'paymentID',
          type: 'text',
          label: l('YooKassa payment ID', 'ID платежа ЮKassa'),
          index: true,
        },
        {
          name: 'status',
          type: 'text',
          label: l('YooKassa status', 'Статус в ЮKassa'),
        },
        {
          name: 'paidWith',
          type: 'text',
          label: l('Paid with', 'Чем оплачено'),
        },
      ],
    },
    {
      name: 'cancellation',
      type: 'group',
      label: l('Cancellation', 'Отмена платежа'),
      admin: {
        // Filled by the system; shown only for a payment that YooKassa canceled.
        readOnly: true,
        condition: (_data, siblingData) =>
          siblingData?.status === 'canceled' || Boolean(siblingData?.cancellation?.reason),
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'reason', type: 'text', label: l('Reason', 'Причина') },
            { name: 'party', type: 'text', label: l('Initiated by', 'Кто отменил') },
          ],
        },
      ],
    },
    {
      // The readable address is on the order; this copy is what the order is created from. It is
      // saved, but hidden: it is for the system, not for people.
      name: 'shippingAddress',
      type: 'json',
      label: l('Shipping address (technical data)', 'Адрес доставки (технические данные)'),
      admin: { hidden: true },
    },
    {
      name: 'delivery',
      type: 'group',
      label: l('Delivery', 'Доставка'),
      // What the adapter saves as `details` becomes the fields "date" and "comment".
      hooks: deliveryGroupHooks,
      admin: {
        // Filled by the system; shown only when the buyer chose a delivery method.
        readOnly: true,
        condition: (_data, siblingData) => Boolean(siblingData?.delivery?.methodID),
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'title', type: 'text', label: l('Delivery method', 'Способ доставки') },
            {
              name: 'amount',
              type: 'number',
              label: l('Delivery cost (minor units)', 'Стоимость доставки (в копейках)'),
            },
          ],
        },
        // The code of the method: saved, but hidden, it is for the system.
        {
          name: 'methodID',
          type: 'text',
          label: l('Delivery method ID', 'ID способа доставки'),
          admin: { hidden: true },
        },
        ...deliveryDetailFields(),
      ],
    },
  ]

  const group = {
    name: NAME,
    type: 'group',
    label: l('YooKassa', 'ЮKassa'),
    ...props.groupOverrides,
    admin: {
      // Filled by the server (payment id, status, address, delivery, UTM): not for hand editing.
      readOnly: true,
      condition: (data: Record<string, unknown> | undefined) => data?.paymentMethod === NAME,
      ...props.groupOverrides?.admin,
    },
    fields:
      typeof props.groupOverrides?.fields === 'function'
        ? props.groupOverrides.fields({ defaultFields: baseFields })
        : baseFields,
  } as GroupField

  const adapter: PaymentAdapter = {
    name: NAME,
    label: props.label ?? 'ЮKassa',
    confirmOrder: confirmOrder(config),
    endpoints: [webhooksEndpoint(config), statusEndpoint(config)],
    group,
    initiatePayment: initiatePayment(config),
  }

  return {
    adapter,
    reconcileTask: (options) => reconcileTask(config, options),
  }
}
