import { describe, expect, it } from 'vitest'

import { asFieldAccess, isAllowed } from '../src/access.js'

const req = { user: { id: 1 } } as never

const inForms = { req, collection: { slug: 'forms' } } as never

describe('asFieldAccess', () => {
  it('lets in only when the access function says true', async () => {
    expect(await asFieldAccess(() => true)(inForms)).toBe(true)
    expect(await asFieldAccess(async () => true)(inForms)).toBe(true)
    expect(await asFieldAccess(() => false)(inForms)).toBe(false)
  })

  it('does not take a query (Where) for a yes', async () => {
    expect(await asFieldAccess(() => ({ id: { equals: 1 } }))(inForms)).toBe(false)
  })

  it('passes the request, the id, the data and the slug of the collection on', async () => {
    let received: unknown

    await asFieldAccess((args) => {
      received = args

      return true
    })({ req, id: 5, data: { a: 1 }, collection: { slug: 'forms' } } as never)

    expect(received).toEqual({ req, id: 5, data: { a: 1 }, slug: 'forms' })
  })

  it('passes the slug of the global when the field belongs to one', async () => {
    let received: { slug?: string } = {}

    await asFieldAccess((args) => {
      received = args

      return true
    })({ req, global: { slug: 'telegram-orders' } } as never)

    expect(received.slug).toBe('telegram-orders')
  })
})

describe('isAllowed', () => {
  it('is true only for true', async () => {
    expect(await isAllowed(() => true, req, 'forms')).toBe(true)
    expect(await isAllowed(() => false, req, 'forms')).toBe(false)
    expect(await isAllowed(() => ({ id: { equals: 1 } }), req, 'forms')).toBe(false)
  })

  it('passes the slug on', async () => {
    let slug: string | undefined

    await isAllowed(
      (args) => {
        slug = args.slug

        return true
      },
      req,
      'forms',
    )

    expect(slug).toBe('forms')
  })
})
