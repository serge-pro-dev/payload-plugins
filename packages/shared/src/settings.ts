import type { Config, Field, GlobalConfig, Payload, PayloadRequest, Tab, TabsField } from 'payload'

import type { SettingsAccess } from './access.js'
import { isRecord } from './cart.js'
import { l, type Localized } from './i18n.js'

/**
 * One section "Settings" in the admin panel, with a tab for every plugin that is installed.
 *
 * A plugin that has settings does not make a global of its own. It adds a **tab** to this one:
 * `withSettingsTab(config, tab, { access })`. The first plugin creates the global, the next ones
 * add their tabs. So the section holds only what the project installed: no Bitrix24 plugin, no
 * Bitrix24 tab. The project can define the global itself with `settingsGlobal` (its own tabs
 * first); the plugins then add their tabs after them.
 *
 * A tab with a `name` keeps its data under that key (`settings.telegram.botToken`), so tabs of
 * different plugins never clash. A tab without a name keeps its fields at the top level of the
 * global: for the settings of the shop itself that other code reads by the field name.
 */

/** Slug of the shared settings global. */
export const SETTINGS_SLUG = 'settings'

/** Menu group of the settings: where the ecommerce plugin and the shop's sections are. */
export const SETTINGS_GROUP = 'Ecommerce'

export type SettingsTab = {
  label: Localized | string
  /** Name of the data of the tab. Without it the fields are at the top level of the global. */
  name?: string
  description?: Localized | string
  fields: Field[]
}

export type SettingsGlobalOptions = {
  /** Who may open and change the settings. See `SettingsAccess`. */
  access: SettingsAccess
  /** Admin menu group. Default "Ecommerce". */
  group?: string | Record<string, string>
  /** Default "settings". */
  slug?: string
}

const toTab = (tab: SettingsTab): Tab =>
  ({
    ...(tab.name ? { name: tab.name } : {}),
    label: tab.label,
    ...(tab.description ? { description: tab.description } : {}),
    fields: tab.fields,
  }) as Tab

const isTabsField = (field: Field): field is TabsField => field.type === 'tabs'

/** The settings global with the given tabs. Plugins add theirs to it with `withSettingsTab`. */
export const settingsGlobal = ({
  access,
  group = SETTINGS_GROUP,
  slug = SETTINGS_SLUG,
  tabs = [],
}: SettingsGlobalOptions & { tabs?: SettingsTab[] }): GlobalConfig => ({
  slug,
  access: { read: access.read, update: access.update },
  admin: { group },
  label: l('Settings', 'Настройки'),
  versions: false,
  fields: [{ type: 'tabs', tabs: tabs.map(toTab) }],
})

/**
 * Adds a tab to the settings global. When no plugin or project has made the global yet, it is
 * created (with the `access` and `group` given here); otherwise the tab goes after the ones
 * that are there. Throws a clear error when the global of the project has no "tabs" field, or
 * the same named tab is added twice.
 */
export const withSettingsTab = (
  config: Config,
  tab: SettingsTab,
  options: SettingsGlobalOptions,
): Config => {
  const slug = options.slug ?? SETTINGS_SLUG
  const globals = config.globals ?? []
  const index = globals.findIndex((global) => global.slug === slug)

  if (index === -1) {
    return { ...config, globals: [...globals, settingsGlobal({ ...options, tabs: [tab] })] }
  }

  const existing = globals[index] as GlobalConfig
  const tabsField = existing.fields.find(isTabsField)

  if (!tabsField) {
    throw new Error(
      `The global "${slug}" must have a "tabs" field: plugins add their settings as tabs. ` +
        'Make the global with settingsGlobal() from @serge-pro-dev/payload-plugins-shared/settings.',
    )
  }

  if (tab.name && tabsField.tabs.some((item) => 'name' in item && item.name === tab.name)) {
    throw new Error(`The global "${slug}" already has the tab "${tab.name}".`)
  }

  const updated: GlobalConfig = {
    ...existing,
    fields: existing.fields.map((field) =>
      field === tabsField ? { ...tabsField, tabs: [...tabsField.tabs, toTab(tab)] } : field,
    ),
  }

  return { ...config, globals: globals.map((global, i) => (i === index ? updated : global)) }
}

/**
 * The saved data of a named tab, `{}` when there is none yet. Reads on the connection of its own
 * unless `req` is given: in a hook that runs inside a transaction (for example when an order is
 * created) do not pass it, so that a failed read cannot break the transaction.
 */
export const readSettingsTab = async (
  payload: Payload,
  name: string,
  options: { req?: PayloadRequest; slug?: string } = {},
): Promise<Record<string, unknown>> => {
  const settings = await payload.findGlobal({
    slug: (options.slug ?? SETTINGS_SLUG) as never,
    depth: 0,
    overrideAccess: true,
    ...(options.req ? { req: options.req } : {}),
  })

  const data = isRecord(settings) ? settings[name] : undefined

  return isRecord(data) ? data : {}
}
