import type { z } from 'zod'
import type { LintRun, Unknown } from '../post-check/diagnostics.js'
import { formSchemas, isFormField } from './forms.js'
import { learningSchemas } from './learning.js'
import { mediaSchemas } from './media.js'
import { spatialSchemas } from './spatial.js'
import type { GenUiComponent } from './types.js'
import type { ContainerType } from './values.js'

const schemas = { ...formSchemas, ...learningSchemas, ...mediaSchemas, ...spatialSchemas }
export type SchemaLeaf = z.infer<(typeof schemas)[keyof typeof schemas]>

type InputField<K extends GenUiComponent['type']> =
  | Exclude<
      keyof Extract<GenUiComponent, { type: K }>,
      'type' | 'truncatedFrom' | 'structureError' | 'overlapError' | 'clampedHeight'
    >
  | (K extends 'preview' ? 'html' : never)

type Leaf = {
  container?: never
  parse: (entry: Unknown) => GenUiComponent | null
  lint: (entry: Unknown, path: string, run: LintRun) => boolean
}

export type ComponentDefinitions<Env> = {
  [K in GenUiComponent['type']]: { fields: readonly InputField<K>[] } & (K extends ContainerType
    ? { container: K; parse: (entry: Unknown, depth: number, env: Env) => GenUiComponent | null }
    : Leaf)
}

/** Derive each strict leaf's field list and both operations from its object schema. */
export const schemaLeaves = Object.fromEntries(
  Object.entries(schemas).map(([type, schema]) => {
    const read = (entry: Unknown) => schema.safeParse({ ...entry, type })
    const leaf: Leaf = {
      parse: entry => read(entry).data ?? null,
      lint(entry, path, run) {
        const result = read(entry)
        if (result.success) {
          if (isFormField(result.data)) run.formFields.push(result.data)
          return true
        }
        for (const issue of result.error.issues.slice(0, 12)) {
          const field =
            path + issue.path.map(key => (typeof key === 'number' ? `[${key}]` : `.${String(key)}`)).join('')
          if (issue.code === 'unrecognized_keys') {
            // The shared walker already reported unknown fields on the component itself.
            if (!issue.path.length) continue
            for (const key of issue.keys.slice(0, 8))
              run.error(`${field}.${key}`, `不认识字段 ${key.slice(0, 48)}`, 'UNKNOWN_FIELD')
          } else run.error(field, issue.message)
        }
        return false
      },
    }
    const fields: readonly string[] = Object.keys(schema.shape).filter(key => key !== 'type')
    return [type, { ...leaf, fields }]
  }),
) as Pick<ComponentDefinitions<never>, keyof typeof schemas>
