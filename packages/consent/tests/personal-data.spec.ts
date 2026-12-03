import { describe, expect, it, vi } from 'vitest'

import { consentPlugin } from '../src/index'
import {
  buildPersonalDataRecord,
  hashConsentText,
  personalDataBeforeChange,
} from '../src/personalData'
import {
  PERSONAL_DATA_BLOCK_SLUG,
  findPersonalDataBlock,
  isConsentValue,
} from '../src/personalDataShared'

const consentBlock = {
  blockType: PERSONAL_DATA_BLOCK_SLUG,
  name: 'personalDataConsent',
  text: 'Я согласен на обработку персональных данных',
  linkLabel: 'Условия обработки',
  linkUrl: '/privacy',
  errorMessage: 'Нужно согласие',
}

const run = async ({
  form,
  data,
  operation = 'create',
}: {
  form: unknown
  data: Record<string, unknown>
  operation?: string
}) => {
  const findByID = vi.fn().mockResolvedValue(form)

  const result = await personalDataBeforeChange({
    data,
    operation,
    req: { payload: { findByID } },
  } as never)

  return { result: result as Record<string, unknown>, findByID }
}

describe('personal data consent helpers', () => {
  it('accepts only true or "true"', () => {
    expect(isConsentValue(true)).toBe(true)
    expect(isConsentValue('true')).toBe(true)
    expect(isConsentValue(false)).toBe(false)
    expect(isConsentValue('false')).toBe(false)
    expect(isConsentValue(undefined)).toBe(false)
  })

  it('finds the consent field of a form', () => {
    expect(findPersonalDataBlock({ fields: [{ blockType: 'text' }, consentBlock] })).toBe(consentBlock)
    expect(findPersonalDataBlock({ fields: [{ blockType: 'text' }] })).toBeNull()
    expect(findPersonalDataBlock({})).toBeNull()
    expect(findPersonalDataBlock(null)).toBeNull()
  })

  it('hashes the wording: stable, and different when text or link change', () => {
    const base = hashConsentText(consentBlock)

    expect(base).toMatch(/^[0-9a-f]{12}$/)
    expect(hashConsentText({ ...consentBlock })).toBe(base)
    expect(hashConsentText({ ...consentBlock, text: 'Другой текст' })).not.toBe(base)
    expect(hashConsentText({ ...consentBlock, linkUrl: '/other' })).not.toBe(base)
  })

  it('builds the record from the form, with the given time', () => {
    const record = buildPersonalDataRecord(consentBlock, new Date('2026-11-29T20:00:00.000Z'))

    expect(record).toEqual({
      given: true,
      at: '2026-11-29T20:00:00.000Z',
      textVersion: hashConsentText(consentBlock),
      text: consentBlock.text,
      linkLabel: consentBlock.linkLabel,
      linkUrl: consentBlock.linkUrl,
    })
  })
})

describe('personalDataBeforeChange', () => {
  const form = { id: 1, fields: [{ blockType: 'text', name: 'name' }, consentBlock] }

  it('refuses a submission without consent, with the form message', async () => {
    await expect(
      run({ form, data: { form: 1, submissionData: [{ field: 'name', value: 'Ivan' }] } }),
    ).rejects.toMatchObject({ message: 'Нужно согласие', status: 400, isPublic: true })

    await expect(
      run({
        form,
        data: { form: 1, submissionData: [{ field: 'personalDataConsent', value: false }] },
      }),
    ).rejects.toMatchObject({ status: 400 })
  })

  it('stores a server-built record when consent is given', async () => {
    const { result } = await run({
      form,
      data: {
        form: 1,
        submissionData: [{ field: 'personalDataConsent', value: true }],
        // forged by the browser: must be replaced
        personalDataConsent: { given: true, at: '2000-01-01T00:00:00.000Z', textVersion: 'forged' },
      },
    })

    const record = result.personalDataConsent as { textVersion: string; at: string }

    expect(record.textVersion).toBe(hashConsentText(consentBlock))
    expect(record.at).not.toBe('2000-01-01T00:00:00.000Z')
  })

  it('accepts the stored string value and a populated form relation', async () => {
    const { result, findByID } = await run({
      form,
      data: { form: { id: 7 }, submissionData: [{ field: 'personalDataConsent', value: 'true' }] },
    })

    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({ collection: 'forms', id: 7 }))
    expect(result.personalDataConsent).toBeDefined()
  })

  it('leaves forms without the field alone and drops a forged record', async () => {
    const { result } = await run({
      form: { id: 1, fields: [{ blockType: 'text', name: 'name' }] },
      data: { form: 1, submissionData: [], personalDataConsent: { given: true } },
    })

    expect(result.personalDataConsent).toBeUndefined()
  })

  it('does nothing on update', async () => {
    const { result, findByID } = await run({
      form,
      operation: 'update',
      data: { form: 1, submissionData: [] },
    })

    expect(findByID).not.toHaveBeenCalled()
    expect(result).toEqual({ form: 1, submissionData: [] })
  })
})

describe('consentPlugin', () => {
  it('adds the field type to forms, the record and hook to submissions, and the global', async () => {
    const config = await consentPlugin()({
      collections: [
        { slug: 'forms', fields: [{ name: 'fields', type: 'blocks', blocks: [] }] },
        { slug: 'form-submissions', fields: [], hooks: {} },
        { slug: 'pages', fields: [] },
      ],
      globals: [],
    } as never)

    const forms = config.collections!.find((item) => item.slug === 'forms')!
    const blocks = (forms.fields[0] as { blocks: { slug: string }[] }).blocks

    expect(blocks.map((block) => block.slug)).toEqual([PERSONAL_DATA_BLOCK_SLUG])

    const submissions = config.collections!.find((item) => item.slug === 'form-submissions')!

    expect(submissions.fields).toHaveLength(1)
    expect(submissions.hooks!.beforeChange).toEqual([personalDataBeforeChange])

    expect(config.globals!.map((item) => item.slug)).toEqual(['consent'])
  })
})
