import type {
  PaymentAdapterClient,
  PaymentAdapterClientArgs,
} from '@payloadcms/plugin-ecommerce/types'

import { NAME } from './methods.js'

export { isOfflineMethod, NAME as OFFLINE_ADAPTER_NAME, OFFLINE_METHODS } from './methods.js'
export type { OfflineMethod } from './methods.js'

/** Client side of the adapter, for `<EcommerceProvider paymentMethods={[...]} />`. */
export const offlineAdapterClient = (props?: PaymentAdapterClientArgs): PaymentAdapterClient => ({
  name: NAME,
  label: props?.label ?? 'Оплата при получении',
  initiatePayment: true,
  confirmOrder: true,
})
