import '@testing-library/jest-dom'
import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ComposeRecipientField from '../compose-recipient-field'

const mockUseRecipientSuggestions = jest.fn()
const mockHandleAdd = jest.fn()

jest.mock('next-intl', () => {
  const strings: Record<string, string> = {
    'recipient_search.loading.string': 'Searching recipients…',
    'recipient_search.suggestions.string': 'Suggested recipients',
  }
  return {
    useTranslations: () => (key: string, values?: Record<string, string>) => {
      const template = strings[key] ?? key
      return values?.email
        ? template.replace('{email}', values.email)
        : template
    },
  }
})

jest.mock('@/features/address_books/hooks/use-recipient-suggestions', () => ({
  useRecipientSuggestions: (...args: unknown[]) =>
    mockUseRecipientSuggestions(...args),
}))

jest.mock('@/components/ui/inputs/input-with-tags', () => ({
  __esModule: true,
  default: ({
    name,
    placeholder,
    value,
    onChange,
    onFocus,
    onBlur,
    role,
    'aria-autocomplete': ariaAutocomplete,
    'aria-expanded': ariaExpanded,
    'aria-controls': ariaControls,
  }: {
    name: string
    placeholder: string
    value?: string
    onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void
    onFocus?: () => void
    onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void
    role?: string
    'aria-autocomplete'?: 'list' | 'none' | 'inline' | 'both'
    'aria-expanded'?: boolean
    'aria-controls'?: string
  }) => (
    <input
      data-testid={name}
      placeholder={placeholder}
      value={value ?? ''}
      onChange={onChange}
      onFocus={onFocus}
      onBlur={onBlur}
      role={role}
      aria-autocomplete={ariaAutocomplete}
      aria-expanded={ariaExpanded}
      aria-controls={ariaControls}
    />
  ),
}))

const ALICE = {
  email: 'alice@example.com',
  name: 'Alice',
  source: 'contact',
}
const BOB = { email: 'bob@example.com', name: 'Bob', source: 'user' }

const mockSuggestions = (suggestions: unknown[], isFetching = false) =>
  mockUseRecipientSuggestions.mockReturnValue({ suggestions, isFetching })

const renderField = () =>
  render(
    <>
      <ComposeRecipientField
        tags={[]}
        remove={jest.fn()}
        handleAdd={mockHandleAdd}
        name="to"
        placeholder="to.string"
      />
      <input data-testid="subject" />
    </>
  )

/** Types a query in the recipient input and waits for the debounced search. */
const typeRecipientQuery = async (value: string) => {
  const input = screen.getByTestId('to')
  fireEvent.focus(input)
  fireEvent.change(input, { target: { value } })
  return screen.findByRole('listbox', { name: 'Suggested recipients' })
}

describe('ComposeRecipientField', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSuggestions([])
  })

  describe('basic rendering', () => {
    it('renders the recipient input', () => {
      render(
        <ComposeRecipientField
          tags={[]}
          remove={jest.fn()}
          handleAdd={mockHandleAdd}
          name="to"
          placeholder="to.string"
        />
      )
      expect(screen.getByTestId('to')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('to.string')).toBeInTheDocument()
    })
  })

  describe('integration', () => {
    it('shows suggestion rows after debounce', async () => {
      mockSuggestions([ALICE])

      renderField()

      const listbox = await typeRecipientQuery('ali')

      expect(mockUseRecipientSuggestions).toHaveBeenCalledWith('ali')
      expect(within(listbox).getByText('Alice')).toBeInTheDocument()
    })

    it('exposes the listbox/option pattern', async () => {
      mockSuggestions([ALICE])

      renderField()

      const listbox = await typeRecipientQuery('ali')
      const option = within(listbox).getByRole('option', {
        name: /alice@example\.com/,
      })

      expect(listbox).toBeInTheDocument()
      expect(option).toHaveAttribute('aria-selected', 'false')

      // The focused row is exposed as the selected option.
      fireEvent.focusIn(option)
      expect(option).toHaveAttribute('aria-selected', 'true')
    })

    it('associates the listbox with the recipient input', async () => {
      mockSuggestions([ALICE])

      renderField()

      const listbox = await typeRecipientQuery('ali')
      const input = screen.getByTestId('to')

      expect(input).toHaveAttribute('role', 'combobox')
      expect(input).toHaveAttribute('aria-autocomplete', 'list')
      expect(input).toHaveAttribute('aria-expanded', 'true')
      expect(input).toHaveAttribute('aria-controls', listbox.id)
    })

    it('announces the loading state outside of the listbox', async () => {
      mockSuggestions([ALICE], true)

      renderField()

      const listbox = await typeRecipientQuery('ali')

      expect(screen.getByRole('status')).toHaveTextContent(
        'Searching recipients…'
      )
      expect(within(listbox).queryByRole('status')).not.toBeInTheDocument()
      expect(within(listbox).getAllByRole('option')).toHaveLength(1)
    })

    it('selects a suggestion on click without stealing the focus', async () => {
      mockSuggestions([BOB])

      renderField()

      const listbox = await typeRecipientQuery('bob')
      const option = within(listbox).getByRole('option', {
        name: /bob@example\.com/,
      })

      // The mousedown only cancels the focus move (the input keeps its focus
      // and its typed value), it must not select the row on its own.
      const mouseDown = createEvent.mouseDown(option, {
        bubbles: true,
        cancelable: true,
      })
      fireEvent(option, mouseDown)
      expect(mouseDown.defaultPrevented).toBe(true)
      expect(mockHandleAdd).not.toHaveBeenCalled()

      fireEvent.click(option)

      expect(mockHandleAdd).toHaveBeenCalledTimes(1)
      expect(mockHandleAdd).toHaveBeenCalledWith('bob@example.com')
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      })
    })

    it('lets keyboard users select a suggestion with Tab + Enter', async () => {
      mockSuggestions([BOB])

      renderField()

      const user = userEvent.setup()
      await user.type(screen.getByTestId('to'), 'bob')

      const option = await screen.findByRole('option', {
        name: /bob@example\.com/,
      })

      // Tab from the input onto the suggestion row: the panel stays open.
      await user.tab()
      expect(option).toHaveFocus()
      expect(screen.getByRole('listbox')).toBeInTheDocument()

      await user.keyboard('{Enter}')

      expect(mockHandleAdd).toHaveBeenCalledTimes(1)
      expect(mockHandleAdd).toHaveBeenCalledWith('bob@example.com')
    })

    it('dismisses the panel when focus leaves the field', async () => {
      mockSuggestions([BOB])

      renderField()

      const user = userEvent.setup()
      await user.type(screen.getByTestId('to'), 'bob')
      await screen.findByRole('option', { name: /bob@example\.com/ })

      await user.tab()
      await user.tab()

      expect(screen.getByTestId('subject')).toHaveFocus()
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      })
    })

    it('adds a typed address when focus leaves the field', async () => {
      mockSuggestions([])

      renderField()

      const user = userEvent.setup()
      await user.type(screen.getByTestId('to'), 'carol@example.com')

      // The first Tab lands on the "add direct" row, the second one leaves
      // the field.
      const option = await screen.findByRole('option')
      await user.tab()
      expect(option).toHaveFocus()
      expect(mockHandleAdd).not.toHaveBeenCalled()

      await user.tab()

      expect(mockHandleAdd).toHaveBeenCalledTimes(1)
      expect(mockHandleAdd).toHaveBeenCalledWith('carol@example.com')
    })
  })
})
