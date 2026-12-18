import { z } from 'zod'
import { MAX_OPTIONS } from './limits.js'
import type { StateValue } from './types.js'

const label = z.string().trim().min(1).max(120)
const field = {
  label,
  stateKey: z
    .string()
    .regex(/^[\w.-]{1,64}$/)
    .refine(key => key !== '__proto__'),
}
const option = z.strictObject({
  value: label.refine(value => !value.includes(','), '多选值不能含英文逗号'),
  label: label.optional(),
})

export const formSchemas = {
  date: z.strictObject({ type: z.literal('date'), ...field }),
  time: z.strictObject({ type: z.literal('time'), ...field }),
  color: z.strictObject({ type: z.literal('color'), ...field }),
  number: z
    .strictObject({
      type: z.literal('number'),
      ...field,
      min: z.number().optional(),
      max: z.number().optional(),
      step: z.number().positive().optional(),
    })
    .refine(item => item.min === undefined || item.max === undefined || item.min < item.max, {
      path: ['max'],
      message: 'max 必须大于 min',
    }),
  multiselect: z.strictObject({
    type: z.literal('multiselect'),
    ...field,
    options: z
      .array(option)
      .min(1)
      .max(MAX_OPTIONS)
      .refine(items => new Set(items.map(item => item.value)).size === items.length, '选项值不能重复'),
  }),
} as const
export type FormField = z.infer<(typeof formSchemas)[keyof typeof formSchemas]>

export function isFormField(item: { type: string }): item is FormField {
  return Object.hasOwn(formSchemas, item.type)
}

export function initialFieldValue(item: FormField, value: StateValue | undefined): StateValue {
  if (value === undefined) {
    if (item.type === 'number') return item.min ?? Math.min(item.max ?? 0, 0)
    return item.type === 'color' ? '#2563eb' : ''
  }
  if (item.type === 'number') {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      (item.min !== undefined && value < item.min) ||
      (item.max !== undefined && value > item.max)
    )
      throw new Error('初始值应为范围内的数字')
    if (item.step !== undefined) {
      const steps = (value - (item.min ?? 0)) / item.step
      if (!Number.isFinite(steps) || Math.abs(steps - Math.round(steps)) > 1e-8) throw new Error('初始值与步长不符')
    }
    return value
  }
  if (typeof value !== 'string') throw new Error('初始值应为字符串')
  if (item.type === 'color' && !/^#[0-9a-f]{6}$/i.test(value)) throw new Error('颜色格式应为 #rrggbb')
  if (!value) return value
  if (item.type === 'date' && (!z.iso.date().safeParse(value).success || value.startsWith('0000')))
    throw new Error('日期格式应为 YYYY-MM-DD')
  if (item.type === 'time' && !z.iso.time({ precision: -1 }).safeParse(value).success)
    throw new Error('时间格式应为 HH:mm')
  if (item.type === 'multiselect') {
    const selected = value.split(',')
    if (new Set(selected).size !== selected.length || selected.some(key => !item.options.some(o => o.value === key)))
      throw new Error('多选初始值使用英文逗号分隔已有选项的 value，不留空格、不重复')
  }
  return value
}
