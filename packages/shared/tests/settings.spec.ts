import type { Config } from 'payload'
import { describe, expect, it } from 'vitest'

import {
  readSettingsTab,
  SETTINGS_SLUG,
  settingsGlobal,
  type SettingsTab,
  withSettingsTab,
} from '../src/settings.js'

const access = { read: () => true, update: () => true }

const telegram: SettingsTab = {
  name: 'telegram',
  label: { en: 'Telegram', ru: 'Telegram' },
  fields: [{ name: 'chatId', type: 'text' }],
}

const delivery: SettingsTab = {
  label: { en: 'Delivery', ru: 'Доставка' },
  fields: [{ name: 'methods', type: 'array', fields: [] }],
}

const tabsOf = (config: Config, slug = SETTINGS_SLUG) => {
  const global = config.globals?.find((item) => item.slug === slug)
  const field = global?.fields.find((item) => item.type === 'tabs')

  return field && field.type === 'tabs' ? field.tabs : []
}

describe('withSettingsTab', () => {
  it('creates the settings global when there is none, with the access and the group given', () => {
    const config = withSettingsTab({ globals: [] } as unknown as Config, telegram, {
      access,
      group: 'Shop',
    })

    const global = config.globals?.[0]

    expect(global?.slug).toBe('settings')
    expect(global?.access).toEqual({ read: access.read, update: access.update })
    expect(global?.admin?.group).toBe('Shop')
    expect(tabsOf(config)).toHaveLength(1)
  })

  it('works when the config has no globals at all', () => {
    const config = withSettingsTab({} as Config, telegram, { access })

    expect(config.globals).toHaveLength(1)
  })

  it('adds the tab after the tabs of the project, and the next plugin after it', () => {
    const base = settingsGlobal({ access, tabs: [delivery] })
    const config = withSettingsTab(
      withSettingsTab({ globals: [base] } as unknown as Config, telegram, { access }),
      { ...telegram, name: 'bitrix24', label: { en: 'Bitrix24', ru: 'Bitrix24' } },
      { access },
    )

    expect(config.globals).toHaveLength(1)
    expect(tabsOf(config).map((tab) => ('name' in tab ? tab.name : 'delivery'))).toEqual([
      'delivery',
      'telegram',
      'bitrix24',
    ])
  })

  it('does not add a name to a tab that has none: its fields stay at the top level', () => {
    const tab = tabsOf(withSettingsTab({} as Config, delivery, { access }))[0]

    expect(tab).not.toHaveProperty('name')
  })

  it('leaves the rest of the config and the other globals as they are', () => {
    const other = { slug: 'header', fields: [] }
    const collections = [{ slug: 'pages', fields: [] }]
    const config = withSettingsTab(
      { collections, globals: [other] } as unknown as Config,
      telegram,
      { access },
    )

    expect(config.collections).toBe(collections)
    expect(config.globals?.[0]).toBe(other)
    expect(config.globals).toHaveLength(2)
  })

  it('uses another slug when asked to', () => {
    const config = withSettingsTab({} as Config, telegram, { access, slug: 'shop-settings' })

    expect(config.globals?.[0]?.slug).toBe('shop-settings')
  })

  it('does not change the config it is given', () => {
    const base = settingsGlobal({ access, tabs: [delivery] })
    const input = { globals: [base] } as unknown as Config

    withSettingsTab(input, telegram, { access })

    expect(tabsOf(input)).toHaveLength(1)
  })

  it('explains the problem when the global of the project has no tabs', () => {
    const plain = { slug: 'settings', fields: [{ name: 'a', type: 'text' }] }

    expect(() =>
      withSettingsTab({ globals: [plain] } as unknown as Config, telegram, { access }),
    ).toThrow(/tabs/)
  })

  it('refuses the same named tab twice', () => {
    const once = withSettingsTab({} as Config, telegram, { access })

    expect(() => withSettingsTab(once, telegram, { access })).toThrow(/already has the tab/)
  })
})

describe('readSettingsTab', () => {
  const calls: Record<string, unknown>[] = []

  const payload = {
    findGlobal: async (args: Record<string, unknown>) => {
      calls.push(args)

      return { telegram: { chatId: '42' }, methods: [] }
    },
  } as never

  it('returns the data of the tab', async () => {
    expect(await readSettingsTab(payload, 'telegram')).toEqual({ chatId: '42' })
  })

  it('returns an empty object for a tab that has no data yet', async () => {
    expect(await readSettingsTab(payload, 'bitrix24')).toEqual({})
  })

  it('reads the settings global without the access rules', async () => {
    calls.length = 0

    await readSettingsTab(payload, 'telegram')

    expect(calls[0]).toMatchObject({ slug: 'settings', depth: 0, overrideAccess: true })
  })

  it('passes `req` only when it is given', async () => {
    const req = { id: 'request' } as never

    calls.length = 0
    await readSettingsTab(payload, 'telegram')
    await readSettingsTab(payload, 'telegram', { req, slug: 'shop-settings' })

    expect(calls[0]).not.toHaveProperty('req')
    expect(calls[1]).toMatchObject({ req, slug: 'shop-settings' })
  })
})
