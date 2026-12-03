import { revalidateTag } from 'next/cache.js'
import type { GlobalAfterChangeHook } from 'payload'

import { ANALYTICS_CACHE_TAG } from '../lib/constants.js'

export const revalidateAnalytics: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) {
    payload.logger.info('Revalidating analytics')

    revalidateTag(ANALYTICS_CACHE_TAG, 'max')
  }

  return doc
}
