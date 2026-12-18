import React from 'react'
import { interpolate } from '../../protocol/values'
import { label } from '../markdown-labels'
import type { ContextBlockProps } from '../card/context'

type ControlProps = ContextBlockProps<'select' | 'slider' | 'checkbox' | 'input' | 'radio'>

export function ControlBlock({ item, context }: ControlProps): React.ReactElement {
  const value = context.state[item.stateKey]
  if (item.type === 'input') {
    const current = typeof value === 'string' ? value : ''
    return (
      <label className="dsh-genui-control">
        <span className="dsh-genui-control-label">{item.label}</span>
        <input
          className="dsh-genui-input"
          type="text"
          value={current}
          placeholder={item.placeholder}
          onChange={event => context.setValue(item.stateKey, event.target.value)}
        />
      </label>
    )
  }
  if (item.type === 'radio') {
    return (
      <div className="dsh-genui-control">
        <span className="dsh-genui-control-label">{item.label}</span>
        <div className="dsh-genui-radios" role="radiogroup" aria-label={item.label}>
          {item.options.map(option => (
            <label key={option.value} className="dsh-genui-radio">
              <input
                type="radio"
                name={`${context.idPrefix}-${item.stateKey}`}
                checked={value === option.value}
                onChange={() => context.setValue(item.stateKey, option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    )
  }
  if (item.type === 'select') {
    return (
      <label className="dsh-genui-control">
        <span className="dsh-genui-control-label">{item.label}</span>
        <select
          className="dsh-genui-select"
          value={typeof value === 'string' ? value : ''}
          onChange={event => context.setValue(item.stateKey, event.target.value)}
        >
          {item.options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    )
  }
  if (item.type === 'slider') {
    const numeric = typeof value === 'number' ? value : item.min
    return (
      <label className="dsh-genui-control">
        <span className="dsh-genui-control-label">
          {item.label}
          <span className="dsh-genui-control-value">{numeric}</span>
        </span>
        <input
          className="dsh-genui-slider"
          type="range"
          min={item.min}
          max={item.max}
          step={item.step}
          value={numeric}
          onChange={event => context.setValue(item.stateKey, Number(event.target.value))}
        />
      </label>
    )
  }
  const checked = value === true
  return (
    <label className="dsh-genui-control dsh-genui-control-inline">
      <input
        type="checkbox"
        checked={checked}
        onChange={event => context.setValue(item.stateKey, event.target.checked)}
      />
      <span className="dsh-genui-control-label">{item.label}</span>
    </label>
  )
}

export function ButtonBlock({ item, context }: ContextBlockProps<'button'>): React.ReactElement {
  const text = interpolate(item.text, context.state)
  const pending = context.pendingLabel === item.label
  return (
    <button
      type="button"
      className="dsh-genui-action"
      disabled={pending}
      onClick={() => context.requestAction(item.action, text, item.label)}
    >
      {pending ? label(context.t, 'ui.sending', '发送中…') : item.label}
    </button>
  )
}
