'use client'

import { Input } from '@/components/ui/input'
import { useTranslations } from 'next-intl'
import { useEffect, useId, useState } from 'react'

interface SecondsInputProps {
  value: number
  onChange: (value: number) => void
}

const MIN = 0
const MAX = 500

/**
 * Accessible, localized input for a duration in seconds.
 * - Uses type="text" + inputMode="numeric" (no native number-spinner/UX quirks)
 * - Empty field does NOT emit onChange (clearing no longer snap-resets to 0)
 * - Out-of-range values are clamped on blur and emitted only if they changed
 */
export function SecondsInput({ value, onChange }: SecondsInputProps) {
  const t = useTranslations('COMPONENTS.seconds-input')
  const inputId = useId()
  const [draft, setDraft] = useState<string>(value === 0 ? '' : String(value))

  useEffect(() => {
    setDraft(value === 0 ? '' : String(value))
  }, [value])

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
        value={draft}
        onChange={(event) => {
          const raw = event.target.value
          // digits only — ignore non-numeric keystrokes entirely
          if (!/^\d*$/.test(raw)) {
            return
          }
          setDraft(raw)
          if (raw !== '') {
            const n = Number(raw)
            if (Number.isFinite(n) && n >= MIN && n <= MAX) {
              commit(n)
            }
          }
        }}
        onBlur={() => {
          if (draft === '') {
            // keep the field blank; value is unchanged
            return
          }
          const n = Number(draft)
          const clamped = Number.isFinite(n)
            ? Math.min(Math.max(n, MIN), MAX)
            : value
          setDraft(clamped === 0 ? '' : String(clamped))
          commit(clamped)
        }}
      />
    </div>
  )
}
