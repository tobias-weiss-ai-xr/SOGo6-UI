import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CalendarDayDatePicker } from '../calendar-day-date-picker'

jest.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) =>
    key === 'pickDate.string' ? 'Pick a date' : key,
}))

jest.mock('@/lib/i18n/date-locales', () => {
  const { enUS } = require('date-fns/locale/en-US')
  return {
    getDateFnsLocale: () => enUS,
  }
})

jest.mock('@/components/ui/calendar-lazy', () => ({
  Calendar: ({
    onSelect,
  }: {
    onSelect: (date: Date | undefined) => void
  }) => (
    <button type="button" onClick={() => onSelect(new Date(2024, 2, 15))}>
      Select March 15
    </button>
  ),
}))

// Local-time constructors keep the date-fns formatting assertions stable
// regardless of the machine's timezone.
const JANUARY_15 = new Date(2024, 0, 15)
const MARCH_15 = new Date(2024, 2, 15)
const CLOSED_NAME = 'Pick a date, January 15th, 2024'
const UPDATED_NAME = 'Pick a date, March 15th, 2024'

describe('CalendarDayDatePicker', () => {
  it('announces the currently selected date in the trigger accessible name', () => {
    render(
      <CalendarDayDatePicker
        date={JANUARY_15}
        onDateSelect={jest.fn()}
        label={<span>15 Jan. 2024</span>}
      />
    )

    const trigger = screen.getByRole('button', { name: CLOSED_NAME })
    expect(trigger).toBeInTheDocument()
  })

  it('keeps Radix popover state semantics on the trigger (aria-expanded / aria-haspopup)', () => {
    render(<CalendarDayDatePicker date={JANUARY_15} onDateSelect={jest.fn()} />)

    const trigger = screen.getByRole('button', { name: CLOSED_NAME })
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('updates the accessible name after picking a date and closes the popover', async () => {
    const user = userEvent.setup()
    const onDateSelect = jest.fn()

    const { rerender } = render(
      <CalendarDayDatePicker
        date={JANUARY_15}
        onDateSelect={onDateSelect}
        label={<span>15 Jan. 2024</span>}
      />
    )

    await user.click(screen.getByRole('button', { name: CLOSED_NAME }))

    const trigger = screen.getByRole('button', { name: CLOSED_NAME })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByRole('button', { name: 'Select March 15' })
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Select March 15' }))

    expect(onDateSelect).toHaveBeenCalledTimes(1)
    expect(onDateSelect).toHaveBeenCalledWith(MARCH_15)

    // Selecting a day closes the popover again
    expect(
      screen.queryByRole('button', { name: 'Select March 15' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: CLOSED_NAME })
    ).toHaveAttribute('aria-expanded', 'false')

    // Once the parent re-renders with the new date, the name follows
    rerender(
      <CalendarDayDatePicker
        date={MARCH_15}
        onDateSelect={onDateSelect}
        label={<span>15 Mar. 2024</span>}
      />
    )
    expect(screen.getByRole('button', { name: UPDATED_NAME })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: CLOSED_NAME })
    ).not.toBeInTheDocument()
  })
})
