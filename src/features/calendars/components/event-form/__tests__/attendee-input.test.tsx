import '@testing-library/jest-dom'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import AttendeeInput from '../attendee-input'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockUseRecipientSuggestions = jest.fn((..._args: any[]) => ({
  suggestions: [] as { email: string; name?: string; source: 'user' | 'contact' | 'list' }[],
  isFetching: false,
}))

jest.mock('@/features/address_books/hooks/use-recipient-suggestions', () => ({
  useRecipientSuggestions: // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (...args: any[]) => mockUseRecipientSuggestions(...args),
}))

jest.mock('next-intl', () => {
  const { calendarsMessagesT } = require('../../calendars-intl-mock')
  return {
    NextIntlClientProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    useLocale: () => 'en',
    useTranslations: (namespace?: string) => {
      if (namespace === 'CALENDARS') {
        return (key: string, values?: Record<string, string | number | boolean | Date>) =>
          calendarsMessagesT(key, values)
      }
      return (key: string) => key
    },
  }
})

describe('AttendeeInput', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseRecipientSuggestions.mockReturnValue({
      suggestions: [],
      isFetching: false,
    })
  })

  describe('basic rendering', () => {
    it('renders the search combobox', () => {
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)
      expect(screen.getByRole('combobox')).toBeInTheDocument()
    })

    it('renders existing attendees as badges', () => {
      render(
        <AttendeeInput
          value={[{ email: 'john@example.com', name: 'John' }]}
          onChange={jest.fn()}
        />
      )
      expect(screen.getByText('John')).toBeInTheDocument()
    })
  })

  describe('keyboard and direct add', () => {
    it('adds a valid email on Enter', () => {
      const onChange = jest.fn()
      render(<AttendeeInput value={[]} onChange={onChange} />)
      const input = screen.getByRole('combobox')
      fireEvent.change(input, { target: { value: 'test@example.com' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(onChange).toHaveBeenCalledWith([{ email: 'test@example.com' }])
    })

    it('shows error for invalid email on Enter', () => {
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)
      const input = screen.getByRole('combobox')
      fireEvent.change(input, { target: { value: 'notanemail' } })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(
        screen.getByText(/please enter a valid email address/i)
      ).toBeInTheDocument()
    })
  })

  describe('removal', () => {
    it('removes an attendee when remove control is activated', () => {
      const onChange = jest.fn()
      render(
        <AttendeeInput
          value={[{ email: 'john@example.com' }]}
          onChange={onChange}
        />
      )
      fireEvent.click(screen.getByRole('button', { name: /remove/i }))
      expect(onChange).toHaveBeenCalledWith([])
    })
  })

  describe('suggestions', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })
    afterEach(() => {
      jest.useRealTimers()
    })

    it('shows suggestion rows when API returns matches', async () => {
      mockUseRecipientSuggestions.mockReturnValue({
        suggestions: [
          {
            email: 'suggest@example.com',
            name: 'Suggest User',
            source: 'user' as const,
          },
        ],
        isFetching: false,
      })
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)
      const input = screen.getByRole('combobox')
      fireEvent.change(input, { target: { value: 'sug' } })
      await act(async () => {
        jest.advanceTimersByTime(300)
      })
      await waitFor(() => {
        expect(screen.getByText('Suggest User')).toBeInTheDocument()
      })
      expect(screen.getByText('suggest@example.com')).toBeInTheDocument()
    })
  })

  describe('accessibility', () => {
    it('exposes combobox semantics on the input', () => {
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)
      const input = screen.getByRole('combobox')
      expect(input).toHaveAttribute('aria-expanded', 'false')
      expect(input).toHaveAttribute('aria-autocomplete', 'list')
    })
  })

  describe('accessible combobox wiring', () => {
    it('takes its accessible name from the localized label, not the placeholder', () => {
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox', {
        name: 'Search attendees by name or email',
      })

      expect(input).toHaveAttribute(
        'aria-label',
        'Search attendees by name or email'
      )
      // Placeholders are not accessible names; the label must not be one.
      expect(input).toHaveAttribute('placeholder', 'Search by name or email...')
    })

    it('controls the listbox and drops the reference while closed', async () => {
      const user = userEvent.setup()
      mockUseRecipientSuggestions.mockReturnValue({
        suggestions: [
          {
            email: 'ann@example.com',
            name: 'Ann Attendee',
            source: 'user' as const,
          },
        ],
        isFetching: false,
      })
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox')
      // While collapsed there is no listbox in the DOM, so no dangling refs.
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(input).not.toHaveAttribute('aria-controls')
      expect(input).not.toHaveAttribute('aria-activedescendant')

      await user.type(input, 'ann')

      const listbox = await screen.findByRole('listbox')
      expect(input).toHaveAttribute('aria-expanded', 'true')
      expect(input.getAttribute('aria-controls')).toBe(listbox.id)
      expect(listbox.id).not.toBe('')
    })

    it('tracks the highlighted option through aria-activedescendant', async () => {
      const user = userEvent.setup()
      mockUseRecipientSuggestions.mockReturnValue({
        suggestions: [
          {
            email: 'ann@example.com',
            name: 'Ann Attendee',
            source: 'user' as const,
          },
          {
            email: 'bob@example.com',
            name: 'Bob Attendee',
            source: 'user' as const,
          },
        ],
        isFetching: false,
      })
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox')
      await user.type(input, 'att')
      const options = await screen.findAllByRole('option')
      expect(options).toHaveLength(2)

      // The visually highlighted row (bg-muted) is the active descendant.
      expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id)
      expect(options[0]).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('{ArrowDown}')

      const [first, second] = screen.getAllByRole('option')
      expect(input.getAttribute('aria-activedescendant')).toBe(second.id)
      expect(second).toHaveAttribute('aria-selected', 'true')
      expect(first).toHaveAttribute('aria-selected', 'false')

      await user.keyboard('{ArrowUp}')

      expect(input.getAttribute('aria-activedescendant')).toBe(
        screen.getAllByRole('option')[0].id
      )
    })

    it('tracks the "add directly" row as the last listbox option', async () => {
      const user = userEvent.setup()
      mockUseRecipientSuggestions.mockReturnValue({
        suggestions: [],
        isFetching: false,
      })
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox')
      await user.type(input, 'new@example.com')

      const directRow = await screen.findByRole('option')
      const listbox = directRow.closest('[role="listbox"]')
      expect(input.getAttribute('aria-controls')).toBe(listbox?.id)
      expect(input.getAttribute('aria-activedescendant')).toBe(directRow.id)
      expect(directRow).toHaveAttribute('aria-selected', 'true')
      expect(directRow).toHaveTextContent('Add "new@example.com" directly')
    })
  })

  describe('error announcements', () => {
    it('renders validation errors as an alert region tied to the input', async () => {
      const user = userEvent.setup()
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()

      await user.type(input, 'notanemail')
      await user.keyboard('{Enter}')

      const alert = screen.getByRole('alert')
      expect(alert).toHaveTextContent(/please enter a valid email address/i)
      expect(alert).toHaveAttribute('aria-live', 'polite')
      expect(input.getAttribute('aria-describedby')).toBe(alert.id)

      // Typing again clears the message (and its link to the input).
      await user.type(input, 'x')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(input).not.toHaveAttribute('aria-describedby')
    })

    it('re-announces an identical error when it repeats', async () => {
      const user = userEvent.setup()
      render(<AttendeeInput value={[]} onChange={jest.fn()} />)

      const input = screen.getByRole('combobox')
      await user.type(input, 'notanemail')
      await user.keyboard('{Enter}')

      const firstAlert = screen.getByRole('alert')

      await user.keyboard('{Enter}')

      const secondAlert = screen.getByRole('alert')
      expect(secondAlert).toHaveTextContent(
        /please enter a valid email address/i
      )
      // Same message, fresh DOM node -> screen readers announce it again.
      expect(secondAlert).not.toBe(firstAlert)
    })

    it('announces the max attendees limit', async () => {
      const user = userEvent.setup()
      const onChange = jest.fn()
      render(
        <AttendeeInput
          value={[{ email: 'john@example.com' }]}
          onChange={onChange}
          maxAttendees={1}
        />
      )

      const input = screen.getByRole('combobox')
      await user.type(input, 'someone@example.com')
      await user.keyboard('{Enter}')

      expect(screen.getByRole('alert')).toHaveTextContent(
        /maximum 1 participants reached/i
      )
      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('dismiss button target size', () => {
    it('keeps the 12px icon visual but widens the hit area to 24px', () => {
      render(
        <AttendeeInput
          value={[{ email: 'john@example.com' }]}
          onChange={jest.fn()}
        />
      )

      const dismiss = screen.getByRole('button', {
        name: 'Remove john@example.com',
      })
      // The glyph stays 12px ...
      expect(dismiss.querySelector('svg')?.getAttribute('class')).toContain(
        'h-3'
      )
      // ... while an invisible pseudo element adds 6px per side (24px target).
      expect(dismiss.className).toContain('relative')
      expect(dismiss.className).toContain('after:absolute')
      expect(dismiss.className).toContain('after:-inset-1.5')
      // The decorative glyph is hidden from the accessible tree.
      expect(dismiss.querySelector('svg')).toHaveAttribute(
        'aria-hidden',
        'true'
      )
    })
  })
})
