import { useEffect, useState, type ReactNode } from 'react'
import { centsFromInput, formatCents, percentFromInput } from '../lib/format'

interface IconButtonProps {
  label: string
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  active?: boolean
  danger?: boolean
  type?: 'button' | 'submit'
}

export function IconButton({
  label,
  children,
  onClick,
  disabled = false,
  active = false,
  danger = false,
  type = 'button',
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`icon-button${active ? ' is-active' : ''}${danger ? ' is-danger' : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={option.value === value ? 'is-selected' : ''}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function MoneyInput({
  cents,
  onCommit,
  ariaLabel,
  disabled = false,
  compact = false,
}: {
  cents: number
  onCommit: (cents: number) => void
  ariaLabel: string
  disabled?: boolean
  compact?: boolean
}) {
  const [value, setValue] = useState(formatCents(cents))
  const [invalid, setInvalid] = useState(false)

  useEffect(() => {
    setValue(formatCents(cents))
    setInvalid(false)
  }, [cents])

  const commit = () => {
    const next = centsFromInput(value)
    if (next === null) {
      setValue(formatCents(cents))
      setInvalid(true)
      return
    }
    setInvalid(false)
    onCommit(next)
  }

  return (
    <div className={`money-input${compact ? ' is-compact' : ''}${invalid ? ' is-invalid' : ''}`}>
      <span>¥</span>
      <input
        value={value}
        inputMode="decimal"
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value
          if (/^\d*(?:\.\d{0,2})?$/.test(next.replaceAll(',', ''))) {
            setValue(next)
            setInvalid(false)
          }
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') {
            setValue(formatCents(cents))
            event.currentTarget.blur()
          }
        }}
      />
    </div>
  )
}

export function PercentInput({
  basisPoints,
  onCommit,
  ariaLabel,
  disabled = false,
}: {
  basisPoints: number
  onCommit: (basisPoints: number) => void
  ariaLabel: string
  disabled?: boolean
}) {
  const [value, setValue] = useState((basisPoints / 100).toFixed(1))

  useEffect(() => {
    setValue((basisPoints / 100).toFixed(1))
  }, [basisPoints])

  const commit = () => {
    const next = percentFromInput(value)
    if (next === null) {
      setValue((basisPoints / 100).toFixed(1))
      return
    }
    onCommit(next)
  }

  return (
    <div className="percent-input">
      <input
        value={value}
        inputMode="decimal"
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value
          if (/^\d*(?:\.\d{0,2})?$/.test(next)) setValue(next)
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      <span>%</span>
    </div>
  )
}
