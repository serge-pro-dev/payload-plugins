import type { SettingsAccess } from '@serge-pro-dev/payload-plugins-shared/access'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import { SETTINGS_SLUG, withSettingsTab } from '@serge-pro-dev/payload-plugins-shared/settings'
import type { Plugin } from 'payload'

import { deliveryOptionsEndpoint } from './runtime.js'
import { deliveryFields } from './settings.js'

export type DeliveryPluginOptions = {
  /**
   * Who may open and change the settings. Required on purpose: in a shop the buyers are users
   * too, so "logged in" is not enough. Pass your admin-only access functions. Used only when the
   * plugin has to create the settings global itself.
   */
  access: SettingsAccess
  /** Admin menu group of the settings global (when the plugin creates it). Default "Ecommerce". */
  group?: string | Record<string, string>
  /**
   * Slug of the settings global with the delivery methods. Default "settings". Pass the same
   * slug to `deliveryResolver`.
   */
  slug?: string
  /** Decimal places of the shop currency. Default 2. */
  decimals?: number
  /**
   * `false`: do not add the tab "Delivery". The project puts `deliveryFields()` in a tab of its
   * own, for example next to its own settings of the checkout. The endpoint is still added.
   */
  tab?: false
}

/**
 * Adds the tab "Delivery" to the settings of the shop (the global "settings", created if no one
 * has made it yet) and the endpoint `POST /api/delivery/options` that the checkout calls.
 *
 *   plugins: [deliveryPlugin({ access: { read: isAdmin, update: isAdmin } })]
 *
 * The cost of the chosen method goes into the payment: pass `deliveryResolver()` to the payment
 * adapters.
 */
export const deliveryPlugin =
  ({ access, decimals, group, slug = SETTINGS_SLUG, tab }: DeliveryPluginOptions): Plugin =>
  (incomingConfig) => {
    const config =
      tab === false
        ? incomingConfig
        : withSettingsTab(
            incomingConfig,
            { label: l('Delivery', 'Доставка'), fields: deliveryFields() },
            { access, group, slug },
          )

    return {
      ...config,
      endpoints: [...(config.endpoints || []), deliveryOptionsEndpoint({ decimals, slug })],
    }
  }
