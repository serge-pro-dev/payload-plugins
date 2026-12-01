import type { CheckboxField } from 'payload'

import { l, type Localized } from './i18n.js'

/**
 * Integrations are enabled unless explicitly switched off. Rows that were saved
 * before the checkbox existed have no value (null/undefined) and stay enabled.
 */
export const isEnabled = (value: unknown): boolean => value !== false

type EnabledFieldOptions = {
  name: string
  label?: Localized
  description?: Localized
  /** Same access rules as the rest of the integration settings. */
  access?: CheckboxField['access']
}

/** A plain "Enabled" checkbox, on by default. */
export const enabledField = ({
  name,
  label = l('Enabled', 'Включено'),
  description,
  access,
}: EnabledFieldOptions): CheckboxField => ({
  name,
  type: 'checkbox',
  label,
  defaultValue: true,
  ...(access ? { access } : {}),
  ...(description ? { admin: { description } } : {}),
})
