import type { ConsentLanguage } from '@serge-pro-dev/payload-plugins-shared/consent'
import type { Plugin } from 'payload'

import { createConsentGlobal } from './config.js'
import { createPersonalDataBlock } from './formField.js'
import { personalDataBeforeChange, personalDataRecordField } from './personalData.js'
import type { PersonalDataTexts } from './personalDataShared.js'

export type ConsentPluginOptions = {
  /** Language of the default texts. Defaults to "ru". */
  defaultLanguage?: ConsentLanguage
  /** Defaults of the "Personal data consent" form field (text, link, error message). */
  personalData?: Partial<PersonalDataTexts>
}

/**
 * Adds the "Consent Settings" global and the "Personal data consent" field type
 * of the form builder. Register it after formBuilderPlugin. Render <Consent />
 * (banner) once in the root layout and, for Google Consent Mode, <ConsentHead />
 * inside <head>; both come from "@serge-pro-dev/payload-plugin-consent/rsc".
 */
export const consentPlugin =
  (options: ConsentPluginOptions = {}): Plugin =>
  (incomingConfig) => {
    const language = options.defaultLanguage ?? 'ru'

    const collections = (incomingConfig.collections || []).map((collection) => {
      if (collection.slug === 'forms') {
        return {
          ...collection,
          fields: collection.fields.map((field) =>
            field.type === 'blocks' && 'name' in field && field.name === 'fields'
              ? {
                  ...field,
                  blocks: [...field.blocks, createPersonalDataBlock(language, options.personalData)],
                }
              : field,
          ),
        }
      }

      if (collection.slug === 'form-submissions') {
        return {
          ...collection,
          fields: [...collection.fields, personalDataRecordField],
          hooks: {
            ...collection.hooks,
            beforeChange: [...(collection.hooks?.beforeChange || []), personalDataBeforeChange],
          },
        }
      }

      return collection
    })

    return {
      ...incomingConfig,
      collections,
      globals: [...(incomingConfig.globals || []), createConsentGlobal(options)],
    }
  }

export type { PersonalDataTexts } from './personalDataShared.js'
