'use client'

import { Input } from '@/components/ui/input'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'

interface SecondsInputProps {
  value: number
  onChange: (value: number) => void
}

const MIN = 0
const MAX = 500

/**
 * Accessible, localized input for a duration in seconds.
 * - Uses type="text" + inputMode="numeric" (no native number-spinner quirks)
 * - Empty field does NOT emit onChange (clearing no longer snap-resets to 0)
 * - Out-of-range values are clamped on blur and emitted only if they changed
 * - The visible text is prop-derived whenever the user is not typing, so
 *   external `value` changes are reflected without effects or render-refs.
 */
export function SecondsInput({ value, onChange }: SecondsInputProps) {
  const t = useTranslations('COMPONENTS.seconds-input')
  const inputId = useId()
  // Transient raw input while the user is editing; null = follow the prop.
  const [raw, setRaw] = useState<string | null>(null)
  const display = raw ?? (value === 0 ? '' : String(value))

  const commit = (next: number) => {
    if (next !== value) {
      onChange(next)
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor={inputId}
        className="text-foreground text-sm font-medium whitespace-nowrap"
      >
        {t('label.string')}
      </label>
      <Input
        id={inputId}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={t('placeholder.string')}
        className="w-24"
        value={display}
        onChange={(event) => {
          const nextRaw = event.target.value
          // digits only — ignore non-numeric keystrokes entirely
          if (!/^\d*$/.test(nextRaw)) {
            return
          }
          setRaw(nextRaw)
          if (nextRaw !== '') {
            const n = Number(nextRaw)
            if (Number.isFinite(n) && n >= MIN && n <= MAX) {
              commit(n)
            }
          }
        }}
        onBlur={() => {
          if (raw === null || raw === '') {
            // leave the field blank; value is unchanged
            setRaw(null)
            return
          }
          const n = Number(raw)
          const clamped = Number.isFinite(n)
            ? Math.min(Math.max(n, MIN), MAX)
            : value
          setRaw(null)
          if (clamped !== value) {
            onChange(clamped)
          }
        }}
      />
    </div>
  )
}
