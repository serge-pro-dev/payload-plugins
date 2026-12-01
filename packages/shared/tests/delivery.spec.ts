import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchWithTimeout, queueTask, resolveDeliveryMode, withTask } from '../src/delivery'

describe('resolveDeliveryMode', () => {
  it('only "queue" enables the queue', () => {
    expect(resolveDeliveryMode('queue')).toBe('queue')
    expect(resolveDeliveryMode('sync')).toBe('sync')
    expect(resolveDeliveryMode(undefined)).toBe('sync')
    expect(resolveDeliveryMode('QUEUE')).toBe('sync')
  })
})

describe('withTask', () => {
  it('appends the task without touching existing jobs config', () => {
    const existing = { slug: 'a', handler: async () => ({ output: {} }) }
    const added = { slug: 'b', handler: async () => ({ output: {} }) }

    const result = withTask(
      { jobs: { deleteJobOnComplete: false, tasks: [existing] } } as never,
      added as never,
    )

    expect(result.jobs?.deleteJobOnComplete).toBe(false)
    expect(result.jobs?.tasks?.map((task) => task.slug)).toEqual(['a', 'b'])
  })

  it('creates the jobs config when there is none', () => {
    const result = withTask({} as never, { slug: 'b', handler: async () => ({ output: {} }) } as never)

    expect(result.jobs?.tasks).toHaveLength(1)
  })
})

describe('queueTask', () => {
  it('passes the task, input, queue and req to payload.jobs.queue, bypassing access control', async () => {
    const queue = vi.fn().mockResolvedValue({})
    const req = { payload: { jobs: { queue } } }

    await queueTask(req as never, 'sendX', { a: 1 }, 'notifications')

    expect(queue).toHaveBeenCalledWith({
      input: { a: 1 },
      overrideAccess: true,
      queue: 'notifications',
      req,
      task: 'sendX',
    })
  })

  it('propagates queueing errors so callers can fall back to sync delivery', async () => {
    const req = { payload: { jobs: { queue: vi.fn().mockRejectedValue(new Error('no such task')) } } }

    await expect(queueTask(req as never, 'sendX', {})).rejects.toThrow('no such task')
  })
})

describe('fetchWithTimeout', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('refuses redirects and sets an abort signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))

    vi.stubGlobal('fetch', fetchMock)

    await fetchWithTimeout('https://example.com', { method: 'POST' }, 1000)

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit

    expect(init.method).toBe('POST')
    expect(init.redirect).toBe('error')
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('aborts a request that takes too long', async () => {
    vi.stubGlobal(
      'fetch',
      (_url: unknown, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        }),
    )

    await expect(fetchWithTimeout('https://example.com', {}, 30)).rejects.toBeDefined()
  })
})
