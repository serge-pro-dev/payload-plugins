import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import type { SelectField } from 'payload'

/** `vat_code` values of the YooKassa receipt API. */
export const VAT_CODE_OPTIONS = [
  { value: '1', label: l('Without VAT', 'Без НДС') },
  { value: '2', label: l('VAT 0%', 'НДС 0%') },
  { value: '3', label: l('VAT 10%', 'НДС 10%') },
  { value: '4', label: l('VAT 20%', 'НДС 20%') },
  { value: '5', label: l('VAT 10/110', 'НДС 10/110') },
  { value: '6', label: l('VAT 20/120', 'НДС 20/120') },
  { value: '7', label: l('VAT 5%', 'НДС 5%') },
  { value: '8', label: l('VAT 7%', 'НДС 7%') },
  { value: '9', label: l('VAT 5/105', 'НДС 5/105') },
  { value: '10', label: l('VAT 7/107', 'НДС 7/107') },
  { value: '11', label: l('VAT 22%', 'НДС 22%') },
  { value: '12', label: l('VAT 22/122', 'НДС 22/122') },
]

/**
 * Optional product (and variant) field: the VAT rate for the 54-FZ receipt.
 * Add it to your products override; the adapter falls back to `receipt.defaultVatCode`.
 *
 *   fields: [...defaultCollection.fields, vatCodeField()]
 */
export const vatCodeField = (overrides: Partial<SelectField> = {}): SelectField =>
  ({
    name: 'vatCode',
    type: 'select',
    label: l('VAT rate for receipts', 'Ставка НДС для чека'),
    options: VAT_CODE_OPTIONS,
    admin: {
      description: l(
        'Used in the receipt sent by YooKassa. Empty means the default of the payment settings.',
        'Передаётся в чек ЮKassa. Если не выбрано, берётся ставка по умолчанию из настроек оплаты.',
      ),
    },
    ...overrides,
  }) as SelectField
