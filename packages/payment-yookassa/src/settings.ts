import type { SettingsAccess } from '@serge-pro-dev/payload-plugins-shared/access'
import { l } from '@serge-pro-dev/payload-plugins-shared/i18n'
import {
  readSettingsTab,
  SETTINGS_SLUG,
  type SettingsTab,
  withSettingsTab,
} from '@serge-pro-dev/payload-plugins-shared/settings'
import type { Plugin } from 'payload'

import { VAT_CODE_OPTIONS } from './fields.js'
import type { ReceiptOptions, TaxSystemCode } from './receipt.js'
import { isVatCode } from './receipt.js'
import type { ReceiptResolver } from './types.js'

/** The tab of the receipt settings keeps its data under this name: `settings.receipts`. */
export const RECEIPTS_TAB = 'receipts'

const TAX_SYSTEM_OPTIONS = [
  { value: '1', label: l('General (OSN)', 'Общая система (ОСН)') },
  { value: '2', label: l('Simplified, income (USN)', 'Упрощённая, доходы (УСН)') },
  {
    value: '3',
    label: l('Simplified, income minus expenses (USN)', 'Упрощённая, доходы минус расходы (УСН)'),
  },
  { value: '4', label: l('Single imputed income tax (ENVD)', 'Единый налог на вмену (ЕНВД)') },
  { value: '5', label: l('Single agricultural tax (ESN)', 'Единый сельхозналог (ЕСХН)') },
  { value: '6', label: l('Patent', 'Патентная система') },
]

const PAYMENT_SUBJECT_OPTIONS = [
  { value: 'commodity', label: l('Goods', 'Товар') },
  { value: 'service', label: l('Service', 'Услуга') },
  { value: 'job', label: l('Work', 'Работа') },
  { value: 'intellectual_activity', label: l('Intellectual property', 'Результаты интеллектуальной деятельности') },
  { value: 'payment', label: l('Payment', 'Платёж') },
  { value: 'composite', label: l('Composite item', 'Составной предмет расчёта') },
  { value: 'another', label: l('Other', 'Иной предмет расчёта') },
]

const PAYMENT_MODE_OPTIONS = [
  { value: 'full_payment', label: l('Full payment', 'Полная оплата') },
  { value: 'full_prepayment', label: l('Full prepayment', 'Полная предоплата') },
  { value: 'partial_prepayment', label: l('Partial prepayment', 'Частичная предоплата') },
  { value: 'advance', label: l('Advance', 'Аванс') },
  { value: 'partial_payment', label: l('Partial payment and credit', 'Частичная оплата и кредит') },
  { value: 'credit', label: l('Credit', 'Кредит') },
  { value: 'credit_payment', label: l('Credit payment', 'Выплата по кредиту') },
]

/**
 * The tab "Receipts (54-FZ)" of the shop settings. `yookassaSettingsPlugin` adds it; it can
 * also be put in a tab of your own with `withSettingsTab`.
 */
export const receiptsTab = (): SettingsTab => ({
  name: RECEIPTS_TAB,
  label: l('Receipts (54-FZ)', 'Чеки (54-ФЗ)'),
  fields: [
    {
      name: 'receiptsEnabled',
      type: 'checkbox',
      defaultValue: false,
      label: l('Send receipts (54-FZ)', 'Отправлять чеки (54-ФЗ)'),
      admin: {
        description: l(
          'Turn on only when "Receipts from YooKassa" is connected in the YooKassa shop, otherwise payments are rejected.',
          'Включайте, только если в магазине ЮKassa подключены «Чеки от ЮKassa», иначе платежи будут отклоняться.',
        ),
      },
    },
    {
      type: 'collapsible',
      label: l('Receipt parameters', 'Параметры чека'),
      // `siblingData` is the data of this tab.
      admin: { condition: (_data, siblingData) => siblingData?.receiptsEnabled === true },
      fields: [
        {
          name: 'taxSystemCode',
          type: 'select',
          options: TAX_SYSTEM_OPTIONS,
          label: l('Tax system', 'Система налогообложения'),
          admin: {
            description: l(
              'Fill in only when the shop has several tax systems. Otherwise leave empty.',
              'Заполняйте, только если в магазине несколько систем налогообложения. Иначе оставьте пустым.',
            ),
          },
        },
        {
          name: 'defaultVatCode',
          type: 'select',
          defaultValue: '1',
          options: VAT_CODE_OPTIONS,
          label: l('Default VAT rate', 'Ставка НДС по умолчанию'),
          admin: {
            description: l(
              'Used for products without their own VAT rate.',
              'Для товаров, у которых не задана своя ставка.',
            ),
          },
        },
        {
          name: 'deliveryVatCode',
          type: 'select',
          options: VAT_CODE_OPTIONS,
          label: l('VAT rate of the delivery', 'Ставка НДС доставки'),
          admin: {
            description: l(
              'Empty means the default VAT rate.',
              'Пусто — ставка по умолчанию.',
            ),
          },
        },
        {
          name: 'paymentSubject',
          type: 'select',
          defaultValue: 'commodity',
          options: PAYMENT_SUBJECT_OPTIONS,
          label: l('Subject of payment', 'Признак предмета расчёта'),
        },
        {
          name: 'paymentMode',
          type: 'select',
          defaultValue: 'full_payment',
          options: PAYMENT_MODE_OPTIONS,
          label: l('Method of payment', 'Признак способа расчёта'),
        },
      ],
    },
  ],
})

export type YooKassaSettingsPluginOptions = {
  /**
   * Who may open and change the settings. Required on purpose: in a shop the buyers are users
   * too, so "logged in" is not enough. Used only when the plugin has to create the settings
   * global itself.
   */
  access: SettingsAccess
  /** Admin menu group of the settings global (when the plugin creates it). Default "Ecommerce". */
  group?: string | Record<string, string>
  /** Slug of the settings global. Default "settings". Pass the same slug to `receiptFromSettings`. */
  slug?: string
}

/**
 * Adds the tab "Receipts (54-FZ)" to the settings of the shop (the global "settings", created if
 * no one has made it yet). Pass `receipt: receiptFromSettings()` to the adapter to use it.
 *
 *   plugins: [yookassaSettingsPlugin({ access: { read: isAdmin, update: isAdmin } })]
 */
export const yookassaSettingsPlugin =
  ({ access, group, slug = SETTINGS_SLUG }: YooKassaSettingsPluginOptions): Plugin =>
  (incomingConfig) =>
    withSettingsTab(incomingConfig, receiptsTab(), { access, group, slug })

const isOneOf = (value: unknown, options: { value: string }[]): value is string =>
  typeof value === 'string' && options.some((option) => option.value === value)

/**
 * Turns the saved settings into the adapter's receipt options, `false` when receipts are off.
 * Unknown or empty values fall back to the adapter defaults instead of breaking a payment.
 * It takes the data of the tab (`settings.receipts`).
 */
export const settingsToReceipt = (settings: unknown): false | ReceiptOptions => {
  if (typeof settings !== 'object' || settings === null) return false

  const data = settings as Record<string, unknown>

  if (data.receiptsEnabled !== true) return false

  const taxSystem = Number(data.taxSystemCode)
  const vatCode = Number(data.defaultVatCode)
  // Number(null) is 0, which is not a VAT code, so an empty select falls back to the default.
  const deliveryVatCode = Number(data.deliveryVatCode)

  return {
    ...(Number.isInteger(taxSystem) && taxSystem >= 1 && taxSystem <= 6
      ? { taxSystemCode: taxSystem as TaxSystemCode }
      : {}),
    ...(isVatCode(vatCode) ? { defaultVatCode: vatCode } : {}),
    ...(isVatCode(deliveryVatCode) ? { deliveryVatCode } : {}),
    ...(isOneOf(data.paymentSubject, PAYMENT_SUBJECT_OPTIONS)
      ? { paymentSubject: data.paymentSubject }
      : {}),
    ...(isOneOf(data.paymentMode, PAYMENT_MODE_OPTIONS) ? { paymentMode: data.paymentMode } : {}),
  }
}

/**
 * Reads the receipt settings for every payment, so a change in the admin panel applies at
 * once, without a restart.
 */
export const receiptFromSettings =
  (slug: string = SETTINGS_SLUG): ReceiptResolver =>
  async ({ req }) =>
    settingsToReceipt(await readSettingsTab(req.payload, RECEIPTS_TAB, { req, slug }))
