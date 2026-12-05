'use client'

import { cn } from '@/lib/utils'
import { Check } from 'lucide-react'
import { memo, useCallback, useEffect, useRef, useState } from 'react'

type TaskCompleteCheckboxProps = {
  completed: boolean
  label: string
  onToggle: () => Promise<void>
  disabled?: boolean
}

/**
 * This component is intentionally free of i18n: `label` is supplied by the
 * caller and is already localized. The live announcements below are composed
 * from that prop so no new translation keys are needed.
 */
const STATE_COMPLETED = 'completed'
const STATE_INCOMPLETE = 'incomplete'

function buildStateAnnouncement(label: string, checked: boolean) {
  return `${label}, ${checked ? STATE_COMPLETED : STATE_INCOMPLETE}`
}

function buildFailureAnnouncement(label: string, attempted: boolean) {
  return `${label} could not be marked as ${
    attempted ? STATE_COMPLETED : STATE_INCOMPLETE
  }`
}

/**
 * Expands the tap/click target well beyond the 18px visual circle.
 *
 * WCAG 2.5.8 (Target Size Minimum, AA) requires at least 24x24 CSS px, so the
 * painted 18px circle is wrapped in an invisible `::after` hit area. The inset
 * is deliberately limited to 8px per side (34x34 effective target) because the
 * control sits only one `gap-2` away from the row link in compact task lists —
 * a larger pseudo area would start stealing taps from neighbouring rows/links.
 */
const HIT_AREA_CLASSNAME = cn(
  'relative',
  'after:absolute after:-inset-2 after:rounded-full'
)

function TaskCompleteCheckbox({
  completed,
  label,
  onToggle,
  disabled,
}: TaskCompleteCheckboxProps) {
  const [checked, setChecked] = useState(completed)
  const [isPending, setIsPending] = useState(false)
  const [pulse, setPulse] = useState(false)

  /**
   * Announcements are rendered as a keyed child of a persistent live region so
   * that repeating the same message twice still mutates the DOM (and is
   * therefore announced again).
   */
  const [announcement, setAnnouncement] = useState<{
    id: number
    message: string
  } | null>(null)
  const announcementId = useRef(0)
  const pulseTimeout = useRef<number | null>(null)

  const announce = useCallback((message: string) => {
    announcementId.current += 1
    setAnnouncement({ id: announcementId.current, message })
  }, [])

  useEffect(() => {
    setChecked(completed)
  }, [completed])

  // Never leave a pending animation timer running after unmount.
  useEffect(
    () => () => {
      if (pulseTimeout.current !== null) {
        window.clearTimeout(pulseTimeout.current)
      }
    },
    []
  )

  const handleClick = useCallback(async () => {
    if (isPending || disabled) return

    const next = !checked
    setChecked(next)
    setPulse(true)
    /**
     * The optimistic result is announced right away. The in-flight state is
     * already exposed through `aria-busy`, so there is no extra "pending"
     * announcement — announcing both would double-speak on every toggle.
     * A failure replaces it with an explicit message.
     */
    announce(buildStateAnnouncement(label, next))

    setIsPending(true)
    try {
      await onToggle()
    } catch {
      setChecked(!next)
      announce(buildFailureAnnouncement(label, next))
    } finally {
      setIsPending(false)
      if (pulseTimeout.current !== null) {
        window.clearTimeout(pulseTimeout.current)
      }
      pulseTimeout.current = window.setTimeout(() => {
        pulseTimeout.current = null
        setPulse(false)
      }, 350)
    }
  }, [announce, checked, disabled, isPending, label, onToggle])

  return (
    <>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        aria-busy={isPending}
        disabled={disabled || isPending}
        data-testid="task-complete-checkbox"
        onClick={handleClick}
        className={cn(
          'group mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border',
          HIT_AREA_CLASSNAME,
          'transition-[transform,background-color,border-color,box-shadow] duration-200 ease-out',
          'focus-visible:ring-ring cursor-pointer focus-visible:ring-2 focus-visible:outline-none',
          'active:scale-90',
          (disabled || isPending) && 'cursor-not-allowed',
          checked
            ? 'border-primary bg-primary shadow-sm'
            : 'border-muted-foreground/35 bg-background hover:border-primary/55 hover:bg-primary/5',
          pulse && 'scale-110',
          isPending && 'pointer-events-none'
        )}
      >
        <Check
          className={cn(
            'h-3.5 w-3.5 transition-[color,transform] duration-200 ease-out',
            checked
              ? 'text-primary-foreground'
              : 'text-muted-foreground/35 group-hover:text-primary/55'
          )}
          strokeWidth={2}
          aria-hidden
        />
      </button>

      {/* Screen-reader feedback for the (otherwise silent) state change. */}
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="task-complete-checkbox-announcement"
      >
        {announcement ? (
          <span key={announcement.id}>{announcement.message}</span>
        ) : null}
      </span>
    </>
  )
}

export default memo(TaskCompleteCheckbox)
