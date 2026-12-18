import { z } from 'zod'

const text = (max: number) => z.string().trim().min(1).max(max)
const title = text(120)
const distinct = (values: string[]) => new Set(values).size === values.length

const question = z
  .strictObject({
    question: text(1000),
    options: z.array(text(600)).min(2).max(6).refine(distinct, '选项不能重复'),
    answer: z.int().nonnegative(),
    explanation: text(2000),
  })
  .refine(item => item.answer < item.options.length, {
    path: ['answer'],
    message: '答案下标从 0 开始，必须小于选项数',
  })

export const learningSchemas = {
  compare: z
    .strictObject({
      type: z.literal('compare'),
      title: title.optional(),
      columns: z.array(title).min(2).max(4).refine(distinct, '方案名称不能重复'),
      rows: z
        .array(z.strictObject({ label: title, values: z.array(text(600)).min(2).max(4) }))
        .min(1)
        .max(24),
      differencesOnly: z.boolean().optional(),
    })
    .superRefine(({ columns, rows }, ctx) => {
      rows.forEach((row, index) => {
        if (row.values.length !== columns.length) {
          ctx.addIssue({
            code: 'custom',
            path: ['rows', index, 'values'],
            message: `这一行需要提供 ${columns.length} 个值，每个方案对应一个值`,
          })
        }
      })
    }),
  quiz: z.strictObject({
    type: z.literal('quiz'),
    title: title.optional(),
    questions: z.array(question).min(1).max(20),
  }),
  flashcards: z.strictObject({
    type: z.literal('flashcards'),
    title: title.optional(),
    cards: z
      .array(z.strictObject({ front: text(1000), back: text(2000) }))
      .min(1)
      .max(40),
  }),
  walkthrough: z.strictObject({
    type: z.literal('walkthrough'),
    title: title.optional(),
    steps: z
      .array(z.strictObject({ title, hint: text(600).optional(), solution: text(2000) }))
      .min(1)
      .max(20),
  }),
} as const

export type LearningItem = z.infer<(typeof learningSchemas)[keyof typeof learningSchemas]>
