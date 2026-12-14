import type { PaymentAdapter } from '@payloadcms/plugin-ecommerce/types'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { Field, GroupField } from 'payload'

import { confirmOrder } from './confirm.js'
import { initiatePayment } from './initiate.js'
import { NAME, OFFLINE_METHODS } from './methods.js'
import type { OfflineMethod } from './methods.js'
import type { MethodGate, OfflineAdapterProps, ResolvedConfig } from './types.js'

export { isOfflineMethod, NAME as OFFLINE_ADAPTER_NAME, OFFLINE_METHODS } from './methods.js'
export type { OfflineMethod } from './methods.js'
export type { MethodGate, OfflineAdapterProps } from './types.js'

const METHOD_LABELS: Record<OfflineMethod, ReturnType<typeof l>> = {
  cod_cash: l('Cash on delivery', 'Наличными при получении'),
  cod_card: l('Card on delivery', 'Картой при получении'),
  one_click: l('Quick order (agreed by phone)', 'Быстрый заказ (уточнит менеджер)'),
}

const allowEverything: MethodGate = () => true

/**
 * "Pay on delivery" adapter for @payloadcms/plugin-ecommerce: cash or a card to the courier
 * (or at the pickup point). Nothing is charged online.
 *
 *   ecommercePlugin({ payments: { paymentMethods: [offlineAdapter({ ... })] } })
 *
 * The buyer's browser does the two usual steps of the ecommerce plugin, one after the other:
 *
 *   initiatePayment('offline', { additionalData: { offlineMethod: 'cod_cash', ... } })
 *   confirmOrder('offline',    { additionalData: { transactionID } })
 *
 * The order is created at once with the status "processing" and the payment status
 * "unpaid" (and the payment method "cod_cash" or "cod_card"). The manager marks it paid
 * when the money is taken.
 */
export const offlineAdapter = (props: OfflineAdapterProps = {}): PaymentAdapter => {
  const config: ResolvedConfig = {
    allowed: props.allowed ?? allowEverything,
    delivery: props.delivery,
    requirePhone: props.requirePhone ?? false,
    productsSlug: props.productsSlug ?? 'products',
    variantsSlug: props.variantsSlug ?? 'variants',
  }

  const baseFields: Field[] = [
    {
      name: 'method',
      type: 'select',
      label: l('Method', 'Способ'),
      options: OFFLINE_METHODS.map((value) => ({ value, label: METHOD_LABELS[value] })),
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
      // The same: the delivery as the order is created from it. The readable one is on the order.
      name: 'delivery',
      type: 'json',
      label: l('Delivery (technical data)', 'Доставка (технические данные)'),
      admin: { hidden: true },
    },
  ]

  const group = {
    name: NAME,
    type: 'group',
    label: l('Payment on delivery', 'Оплата при получении'),
    ...props.groupOverrides,
    admin: {
      // Filled by the server: not for hand editing.
      readOnly: true,
      condition: (data: Record<string, unknown> | undefined) => data?.paymentMethod === NAME,
      ...props.groupOverrides?.admin,
    },
    fields:
      typeof props.groupOverrides?.fields === 'function'
        ? props.groupOverrides.fields({ defaultFields: baseFields })
        : baseFields,
  } as GroupField

  return {
    name: NAME,
    label: props.label ?? 'Оплата при получении',
    confirmOrder: confirmOrder(),
    group,
    initiatePayment: initiatePayment(config),
  }
}
