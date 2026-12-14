/** Name of the adapter: `/api/payments/offline/initiate`, the value of `paymentMethod` of a transaction. */
export const NAME = 'offline'

/**
 * How the buyer pays. These codes are saved in the order (`paymentMethod`), so the manager
 * sees whether to take cash or a card terminal to the buyer.
 *
 * `one_click` is the quick order ("buy in 1 click"): the payment is agreed on the phone.
 */
export const OFFLINE_METHODS = ['cod_cash', 'cod_card', 'one_click'] as const

export type OfflineMethod = (typeof OFFLINE_METHODS)[number]

export const isOfflineMethod = (value: unknown): value is OfflineMethod =>
  typeof value === 'string' && (OFFLINE_METHODS as readonly string[]).includes(value)
