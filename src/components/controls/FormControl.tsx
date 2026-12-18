import React from 'react'
import type { FormField } from '../../protocol/forms'
import type { RenderContext } from '../card/context'
import { useCardStore } from '../card/use-card-values'

export function FormControl({ item, context }: { item: FormField; context: RenderContext }): React.ReactElement {
  const { store, snapshot } = useCardStore()
  const draft =
    snapshot.drafts && Object.hasOwn(snapshot.drafts, item.stateKey) ? snapshot.drafts[item.stateKey] : undefined
  const value = draft?.value ?? context.state[item.stateKey] ?? ''
  if (item.type === 'multiselect') {
    const selected = new Set(String(value).split(',').filter(Boolean))
    return (
      <fieldset className="dsh-genui-control dsh-genui-multiselect">
        <legend>{item.label}</legend>
        <div className="dsh-genui-radios">
          {item.options.map(option => (
            <label key={option.value} className="dsh-genui-radio">
              <input
                type="checkbox"
                checked={selected.has(option.value)}
                onChange={event => {
                  const next = new Set(selected)
                  if (event.currentTarget.checked) next.add(option.value)
                  else next.delete(option.value)
                  context.setValue(item.stateKey, Array.from(next).join(','))
                }}
              />
              {option.label ?? option.value}
            </label>
          ))}
        </div>
      </fieldset>
    )
  }
  return (
    <label className="dsh-genui-control">
      <span className="dsh-genui-control-label">
        {item.label}
        {item.type === 'color' && <span>{value}</span>}
      </span>
      <input
        className="dsh-genui-input"
        type={item.type}
        aria-invalid={draft !== undefined}
        value={String(value)}
        {...(item.type === 'number' ? { min: item.min, max: item.max, step: item.step ?? 'any' } : {})}
        onChange={event => {
          const input = event.currentTarget
          if (item.type === 'number' && (!input.validity.valid || !Number.isFinite(input.valueAsNumber))) {
            store.setDraft(item.stateKey, input.value, input.validationMessage || '请输入有效数字')
            return
          }
          context.setValue(
            item.stateKey,
            item.type === 'number' && Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : input.value,
          )
        }}
      />
      {draft && (
        <span className="dsh-genui-notice-error" role="status">
          {draft.error}
        </span>
      )}
    </label>
  )
}
