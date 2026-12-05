'use client'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { cn, tagDismissButtonClassName } from '@/lib/utils'
import { Loader2, Search, UserPlus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { useRecipientSuggestions } from '@/features/address_books/hooks/use-recipient-suggestions'
import type { AttendeeInputItem } from '../../calendars-types'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const isValidEmail = (email: string) => EMAIL_RE.test(email)

const STATUS_STYLES: Record<string, string> = {
  accepted: 'bg-emerald-500',
  declined: 'bg-red-500',
  tentative: 'bg-amber-400',
  'needs-action': 'bg-gray-400',
}

/**
 * The painted `X` is only 12x12 px (`h-3 w-3`), far below the WCAG 2.5.8
 * 24x24 px minimum target size. An invisible `::after` keeps the visual
 * footprint untouched (the badge must not grow) while widening the effective
 * hit area to 24x24 px. The inset is capped at 6 px per side so the hit area
 * never reaches the neighbouring badge (`gap-1.5`).
 */
const DISMISS_HIT_AREA_CLASSNAME =
  'relative after:absolute after:-inset-1.5 after:rounded-sm'

interface AttendeeInputProps {
  value: AttendeeInputItem[]
  onChange: (attendees: AttendeeInputItem[]) => void
  className?: string
  disabled?: boolean
  maxAttendees?: number
}

export default function AttendeeInput({
  value,
  onChange,
  className,
  disabled,
  maxAttendees = 50,
}: AttendeeInputProps) {
  const t = useTranslations('CALENDARS')

  const [inputValue, setInputValue] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [panelDismissed, setPanelDismissed] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const [error, setError] = useState<string | null>(null)

  /**
   * Bumped whenever an error is (re-)raised. The `<p role="alert">` below is
   * keyed by it, so repeating the identical message replaces the DOM node and
   * is therefore announced again by screen readers.
   */
  const [errorKey, setErrorKey] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const comboboxId = useId()
  const listboxId = `${comboboxId}-listbox`
  const errorId = `${comboboxId}-error`
  const optionId = (index: number) => `${comboboxId}-option-${index}`

  const announceError = useCallback((message: string) => {
    setError(message)
    setErrorKey((key) => key + 1)
  }, [])

  const clearError = useCallback(() => setError(null), [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(inputValue.trim())
      setPanelDismissed(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [inputValue])

  const { suggestions = [], isFetching } = useRecipientSuggestions(debouncedQ)

  const filteredSuggestions = useMemo(
    () =>
      suggestions
        .filter(
          (s) =>
            !value.some((a) => a.email.toLowerCase() === s.email.toLowerCase())
        )
        .map((suggestion, index) => ({
          uid: `${suggestion.email}-${index}`,
          email: suggestion.email,
          name: suggestion.name ?? suggestion.email,
          department: suggestion.department,
        })),
    [suggestions, value]
  )

  const trimmedDebounced = debouncedQ.trim()
  const showDirectAdd = useMemo(
    () =>
      trimmedDebounced.length >= 2 &&
      isValidEmail(trimmedDebounced) &&
      !filteredSuggestions.some(
        (s) => s.email.toLowerCase() === trimmedDebounced.toLowerCase()
      ),
    [trimmedDebounced, filteredSuggestions]
  )

  const menuAvailable = useMemo(
    () =>
      debouncedQ.length >= 2 &&
      (filteredSuggestions.length > 0 || showDirectAdd),
    [debouncedQ, filteredSuggestions.length, showDirectAdd]
  )

  const isOpen = menuAvailable && !panelDismissed

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPanelDismissed(true)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const addAttendee = useCallback(
    (item: AttendeeInputItem) => {
      if (maxAttendees && value.length >= maxAttendees) {
        announceError(
          t('eventForm.attendees.max_reached.string', { max: maxAttendees })
        )
        return
      }
      if (
        value.some((a) => a.email.toLowerCase() === item.email.toLowerCase())
      ) {
        announceError(t('eventForm.attendees.already_added.string'))
        return
      }
      onChange([...value, item])
      setInputValue('')
      setDebouncedQ('')
      setPanelDismissed(true)
      clearError()
      inputRef.current?.focus()
    },
    [value, onChange, maxAttendees, t, announceError, clearError]
  )

  const handleAddRaw = useCallback(() => {
    const trimmed = inputValue.trim()
    if (!trimmed) return
    if (!isValidEmail(trimmed)) {
      announceError(t('eventForm.attendees.invalid_email.string'))
      return
    }
    addAttendee({ email: trimmed })
  }, [inputValue, addAttendee, t, announceError])

  const handleRemove = useCallback(
    (email: string) => onChange(value.filter((a) => a.email !== email)),
    [value, onChange]
  )

  const suggestionCount = filteredSuggestions.length
  const hasDirectRow = showDirectAdd && isOpen
  const listLength = isOpen ? suggestionCount + (hasDirectRow ? 1 : 0) : 0

  const effectiveHighlight = useMemo(() => {
    if (listLength === 0) return 0
    return Math.min(highlighted, listLength - 1)
  }, [highlighted, listLength])

  /** The highlighted row is announced through aria-activedescendant. */
  const activeOptionId =
    isOpen && listLength > 0 ? optionId(effectiveHighlight) : undefined

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown') {
        if (listLength === 0) return
        e.preventDefault()
        setHighlighted((h) => Math.min(h + 1, listLength - 1))
      } else if (e.key === 'ArrowUp') {
        if (listLength === 0) return
        e.preventDefault()
        setHighlighted((h) => Math.max(h - 1, 0))
      } else if (e.key === 'Escape') {
        setPanelDismissed(true)
      } else if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault()
        if (
          isOpen &&
          effectiveHighlight < suggestionCount &&
          filteredSuggestions[effectiveHighlight]
        ) {
          const s = filteredSuggestions[effectiveHighlight]
          addAttendee({ email: s.email, name: s.name })
        } else {
          handleAddRaw()
        }
      } else if (
        e.key === 'Tab' &&
        isOpen &&
        effectiveHighlight < suggestionCount &&
        filteredSuggestions[effectiveHighlight]
      ) {
        e.preventDefault()
        const s = filteredSuggestions[effectiveHighlight]
        addAttendee({ email: s.email, name: s.name })
      }
    },
    [
      isOpen,
      effectiveHighlight,
      filteredSuggestions,
      addAttendee,
      handleAddRaw,
      listLength,
      suggestionCount,
    ]
  )

  return (
    <div ref={containerRef} className={cn('flex flex-col gap-2', className)}>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((attendee) => (
            <Badge
              key={attendee.email}
              variant="secondary"
              className="flex items-center gap-1.5 pr-1 pl-2"
            >
              {attendee.status && (
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    STATUS_STYLES[attendee.status] ?? 'bg-gray-400'
                  )}
                />
              )}
              <span className="max-w-[140px] truncate text-xs">
                {attendee.name ?? attendee.email}
              </span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemove(attendee.email)}
                  className={cn(
                    DISMISS_HIT_AREA_CLASSNAME,
                    tagDismissButtonClassName(
                      'ml-0.5 rounded-sm opacity-60 hover:opacity-100 focus-visible:ring-2'
                    )
                  )}
                  aria-label={t('eventForm.attendees.remove.string', {
                    email: attendee.email,
                  })}
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}

      {!disabled && (
        <div className="relative">
          <div className="relative flex items-center">
            {isFetching ? (
              <Loader2 className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 animate-spin" />
            ) : (
              <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
            )}
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value)
                setHighlighted(0)
                if (error) clearError()
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                setPanelDismissed(false)
              }}
              placeholder={t('eventForm.attendees.search_placeholder.string')}
              className={cn(
                'pl-8',
                error && 'border-destructive focus-visible:ring-destructive'
              )}
              autoComplete="off"
              role="combobox"
              aria-label={t('eventForm.attendees.search_label.string')}
              aria-expanded={isOpen}
              aria-autocomplete="list"
              aria-controls={isOpen ? listboxId : undefined}
              aria-activedescendant={activeOptionId}
              aria-describedby={error ? errorId : undefined}
            />
          </div>

          {isOpen && (filteredSuggestions.length > 0 || hasDirectRow) && (
            <div
              id={listboxId}
              className="border-border bg-popover absolute z-50 mt-1 w-full overflow-hidden rounded-lg border shadow-lg"
              role="listbox"
            >
              {filteredSuggestions.map((user, idx) => (
                <button
                  key={user.uid}
                  id={optionId(idx)}
                  type="button"
                  role="option"
                  aria-selected={idx === effectiveHighlight}
                  onMouseEnter={() => setHighlighted(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    addAttendee({ email: user.email, name: user.name })
                  }}
                  className={cn(
                    'text-foreground flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left transition-colors',
                    idx === effectiveHighlight
                      ? 'bg-muted'
                      : 'hover:bg-muted/70'
                  )}
                >
                  <div
                    className={cn(
                      'border-border bg-secondary text-secondary-foreground',
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold'
                    )}
                  >
                    {user.name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground truncate text-sm font-medium">
                      {user.name}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {user.email}
                    </p>
                  </div>
                  {user.department && (
                    <span
                      className={cn(
                        'border-border bg-muted/80 text-foreground',
                        'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium'
                      )}
                    >
                      {user.department}
                    </span>
                  )}
                  <UserPlus className="text-muted-foreground h-3.5 w-3.5 shrink-0 opacity-80" />
                </button>
              ))}

              {hasDirectRow && (
                <button
                  type="button"
                  id={optionId(suggestionCount)}
                  role="option"
                  aria-selected={effectiveHighlight === suggestionCount}
                  onMouseEnter={() => setHighlighted(suggestionCount)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    handleAddRaw()
                  }}
                  className={cn(
                    'border-border text-muted-foreground flex w-full cursor-pointer items-center gap-3 border-t px-3 py-2 text-left text-sm transition-colors',
                    effectiveHighlight === suggestionCount
                      ? 'bg-muted text-foreground'
                      : 'hover:bg-muted/70'
                  )}
                >
                  <UserPlus className="h-4 w-4 shrink-0" />
                  {t('eventForm.attendees.add_email_direct.string', {
                    email: trimmedDebounced,
                  })}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p
          key={errorKey}
          id={errorId}
          role="alert"
          aria-live="polite"
          className="text-destructive text-xs"
        >
          {error}
        </p>
      )}
    </div>
  )
}
