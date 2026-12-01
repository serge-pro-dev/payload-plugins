import type { SanitizedConfig } from 'payload'

/**
 * What the server components of the plugins need to reach the CMS: the Payload
 * config of the project (`import config from '@payload-config'`), as it is
 * passed to getPayload().
 */
export type PayloadConfigInput = Promise<SanitizedConfig> | SanitizedConfig
