'use client'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar-lazy'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { getDateFnsLocale } from '@/lib/i18n/date-locales'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { CalendarIcon } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState, type ReactNode } from 'react'

export interface CalendarDayDatePickerProps {
  date: Date
  onDateSelect: (date: Date) => void
  className?: string
  label?: ReactNode
}

/**
 * Invisible hit-area extension for the 24px icon-only trigger.
 *
 * The `::after` pseudo element is absolutely positioned, so it never affects
 * the toolbar layout while widening the effective click/touch target from
 * 24px to 36px — the same size as the toolbar's other icon buttons. The
 * inset is capped at 6px per side because the control sits right next to the
 * visible date label: a larger pseudo area would start stealing taps from it.
 */
const TRIGGER_HIT_AREA_CLASSNAME = cn(
  'relative',
  'after:absolute after:-inset-1.5 after:rounded-md'
)

export function CalendarDayDatePicker({
  date,
  onDateSelect,
  className,
  label,
}: CalendarDayDatePickerProps) {
  const t = useTranslations('CALENDARS.toolbar')
  const locale = useLocale()
  const [open, setOpen] = useState(false)

  /**
   * The trigger's accessible name must include the currently selected date —
   * 'Pick a date' alone leaves a screen-reader user unable to tell which day
   * is active (or whether it changed) before opening the popover.
   */
  const formattedDate = useMemo(
    () => format(date, 'MMMM do, yyyy', { locale: getDateFnsLocale(locale) }),
    [date, locale]
  )

  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 leading-none [&>*:first-child]:leading-none',
        className
      )}
    >
      {label}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'size-6 shrink-0 p-0 -translate-y-px [&_svg]:size-4',
              TRIGGER_HIT_AREA_CLASSNAME
            )}
            aria-label={`${t('pickDate.string')}, ${formattedDate}`}
          >
            <CalendarIcon />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={date}
            onSelect={(selected: Date | undefined) => {
              if (!selected) return
              onDateSelect(selected)
              setOpen(false)
            }}
            defaultMonth={date}
            initialFocus
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
