import '@testing-library/jest-dom'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import {
  MailActionConfirmDialog,
  type MailActionConfirmVariant,
} from '../mail-action-confirm-dialog'

jest.mock('react-dom', () => ({
  ...jest.requireActual('react-dom'),
  createPortal: (children: React.ReactNode) => children,
}))

type RenderOptions = {
  variant?: MailActionConfirmVariant
  isLoading?: boolean
  onConfirm?: () => void
  onOpenChange?: (open: boolean) => void
}

function renderDialog({
  variant = 'delete',
  isLoading = false,
  onConfirm = jest.fn(),
  onOpenChange = jest.fn(),
}: RenderOptions = {}) {
  render(
    <MailActionConfirmDialog
      open
      variant={variant}
      isLoading={isLoading}
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
    />
  )
  return { onConfirm, onOpenChange }
}

/**
 * Mirrors the real caller: the parent owns the `open` state and closes the
 * dialog whenever the component asks it to.
 */
function renderControlled({ isLoading = false } = {}) {
  const onOpenChange = jest.fn()
  const onConfirm = jest.fn()
  const Harness = () => {
    const [open, setOpen] = useState(true)
    return (
      <MailActionConfirmDialog
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next)
          setOpen(next)
        }}
        variant="delete"
        isLoading={isLoading}
        onConfirm={onConfirm}
      />
    )
  }
  render(<Harness />)
  return { onOpenChange, onConfirm }
}

const VARIANTS: { variant: MailActionConfirmVariant; key: string }[] = [
  { variant: 'delete', key: 'delete_confirm' },
  { variant: 'spam', key: 'spam_confirm' },
  { variant: 'ham', key: 'ham_confirm' },
]

describe('MailActionConfirmDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('basic rendering', () => {
    it.each(VARIANTS)(
      'renders title and description for the $variant variant',
      ({ variant, key }) => {
        renderDialog({ variant })
        const dialog = screen.getByRole('alertdialog')
        expect(dialog).toBeInTheDocument()
        expect(
          within(dialog).getByRole('heading', { name: `${key}.title.string` })
        ).toBeInTheDocument()
        expect(
          within(dialog).getByText(`${key}.message.string`)
        ).toBeInTheDocument()
      }
    )

    it.each(VARIANTS)(
      'labels both buttons for the $variant variant',
      ({ variant, key }) => {
        renderDialog({ variant })
        expect(
          screen.getByRole('button', { name: `${key}.cancel.string` })
        ).toBeInTheDocument()
        expect(
          screen.getByRole('button', { name: `${key}.confirm.string` })
        ).toBeInTheDocument()
      }
    )

    it('renders distinct copy per variant', () => {
      renderDialog({ variant: 'spam' })
      expect(screen.getByText('spam_confirm.title.string')).toBeInTheDocument()
      expect(
        screen.queryByText('delete_confirm.title.string')
      ).not.toBeInTheDocument()
    })
  })

  describe('configuration', () => {
    it('calls onConfirm when confirm button is clicked', () => {
      const onConfirm = jest.fn()
      renderDialog({ variant: 'delete', onConfirm })
      fireEvent.click(
        screen.getByRole('button', { name: 'delete_confirm.confirm.string' })
      )
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('fires onConfirm exactly once per click', async () => {
      const user = userEvent.setup()
      const { onConfirm } = renderDialog({ variant: 'spam' })
      await user.click(
        screen.getByRole('button', { name: 'spam_confirm.confirm.string' })
      )
      expect(onConfirm).toHaveBeenCalledTimes(1)
    })

    it('disables actions when isLoading is true', () => {
      renderDialog({ isLoading: true })
      expect(
        screen.getByRole('button', { name: 'delete_confirm.cancel.string' })
      ).toBeDisabled()
      expect(
        screen.getByRole('button', { name: 'delete_confirm.confirm.string' })
      ).toBeDisabled()
    })

    it('does not use destructive styling for other variants', () => {
      renderDialog({ variant: 'spam' })
      const confirmButton = screen.getByRole('button', {
        name: 'spam_confirm.confirm.string',
      })
      expect(confirmButton).not.toHaveClass('bg-destructive')
    })

    it('applies destructive styling for delete variant', () => {
      renderDialog({ variant: 'delete' })
      const confirmButton = screen.getByRole('button', {
        name: 'delete_confirm.confirm.string',
      })
      expect(confirmButton).toHaveClass('bg-destructive')
    })

    it('keeps the confirm label next to the spinner while loading', () => {
      renderDialog({ isLoading: true })
      const confirmButton = screen.getByRole('button', {
        name: 'delete_confirm.confirm.string',
      })
      const spinner = screen.getByTestId('confirm-spinner')
      expect(confirmButton).toHaveTextContent('delete_confirm.confirm.string')
      expect(confirmButton).toContainElement(spinner)
      expect(spinner).toHaveAttribute('aria-hidden', 'true')
      expect(confirmButton).toHaveAttribute('aria-busy', 'true')
    })

    it('marks the dialog itself as busy while loading', () => {
      renderDialog({ isLoading: true })
      expect(screen.getByRole('alertdialog')).toHaveAttribute(
        'aria-busy',
        'true'
      )
    })

    it('is not marked busy while idle', () => {
      renderDialog()
      expect(screen.getByRole('alertdialog')).toHaveAttribute(
        'aria-busy',
        'false'
      )
    })
  })

  describe('accessibility', () => {
    it('exposes alertdialog role', () => {
      renderDialog({ variant: 'spam' })
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    })

    it('keeps an accessible name on the confirm button while loading', () => {
      renderDialog({ isLoading: true })
      expect(
        screen.getByRole('button', { name: 'delete_confirm.confirm.string' })
      ).toHaveAccessibleName('delete_confirm.confirm.string')
    })

    it('focuses Cancel instead of the destructive confirm button', async () => {
      renderDialog({ variant: 'delete' })
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: 'delete_confirm.cancel.string' })
        ).toHaveFocus()
      })
      expect(
        screen.getByRole('button', { name: 'delete_confirm.confirm.string' })
      ).not.toHaveFocus()
    })

    it('keeps the focus on the dialog while the action is in flight', () => {
      renderDialog({ isLoading: true })
      expect(screen.getByRole('alertdialog')).toHaveFocus()
      expect(
        screen.getByRole('button', { name: 'delete_confirm.confirm.string' })
      ).not.toHaveFocus()
    })
  })

  describe('dismissal while the action is in flight', () => {
    it('does not close on Escape while loading', () => {
      const { onOpenChange } = renderControlled({ isLoading: true })
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    })

    it('closes on Escape once the action is no longer in flight', async () => {
      const { onOpenChange } = renderControlled()
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onOpenChange).toHaveBeenCalledWith(false)
      await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      })
    })

    it('does not close when interacting outside while loading', async () => {
      const { onOpenChange } = renderControlled({ isLoading: true })
      // Radix attaches its outside-pointerdown listener on the next task
      await new Promise((resolve) => setTimeout(resolve, 0))
      fireEvent.pointerDown(document.body)
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    })
  })
})
