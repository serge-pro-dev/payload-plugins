import { describe, expect, it } from 'vitest'

import { confirmWithRetry } from '../src/client.js'
import { cancellationMessage } from '../src/messages.js'

describe('cancellationMessage', () => {
  it('has a text for a known reason in both languages', () => {
    expect(cancellationMessage('insufficient_funds', 'ru')).toContain('Недостаточно средств')
    expect(cancellationMessage('insufficient_funds', 'en')).toContain('not enough funds')
  })

  it('defaults to Russian', () => {
    expect(cancellationMessage('card_expired')).toContain('Срок действия')
  })

  it('falls back to a generic text for unknown or missing reasons', () => {
    expect(cancellationMessage('something_new', 'en')).toContain('not completed')
    expect(cancellationMessage(undefined, 'en')).toContain('not completed')
    expect(cancellationMessage(null, 'ru')).toContain('Оплата не прошла')
  })
})

describe('confirmWithRetry', () => {
  it('retries until it succeeds', async () => {
    let calls = 0
    const result = await confirmWithRetry(
      async () => {
        calls += 1
        if (calls < 3) throw new Error('not yet')
        return 'ok'
      },
      { attempts: 5, delayMs: 1 },
    )

    expect(result).toBe('ok')
    expect(calls).toBe(3)
  })

  it('throws the last error after all attempts', async () => {
    let calls = 0

    await expect(
      confirmWithRetry(
        async () => {
          calls += 1
          throw new Error(`fail ${calls}`)
        },
        { attempts: 3, delayMs: 1 },
      ),
    ).rejects.toThrow('fail 3')
  })

  it('stops early when shouldStop says so', async () => {
    let calls = 0

    await expect(
      confirmWithRetry(
        async () => {
          calls += 1
          throw new Error('canceled')
        },
        { attempts: 8, delayMs: 1, shouldStop: () => calls >= 2 },
      ),
    ).rejects.toThrow('canceled')

    expect(calls).toBe(2)
  })
})
