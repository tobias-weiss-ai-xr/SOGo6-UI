import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ColorPicker } from '../../color-picker'

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    (
      ({
        'custom-color': 'Custom Color',
        'choose-color': 'Choose color',
      }) as Record<string, string>
    )[key] || key,
}))

describe('ColorPicker', () => {
  it('renders a block-level trigger (no inline baseline gap in labelled form rows) with an accessible name', () => {
    render(<ColorPicker value="#ef4444" onChange={jest.fn()} />)
    const trigger = screen.getByRole('button', { name: 'Choose color' })
    expect(trigger).toHaveClass('flex', 'h-9', 'w-9')
    expect(trigger).not.toHaveClass('inline-flex')
  })

  it('gives every palette swatch an accessible name', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<ColorPicker value="#ef4444" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Choose color' }))
    const red = await screen.findByRole('button', {
      name: 'Choose color: #ef4444',
    })
    await user.click(red)
    expect(onChange).toHaveBeenCalledWith('#ef4444')
    expect(
      screen.getByRole('button', { name: 'Choose color: #22c55e' })
    ).toBeInTheDocument()
  })
})
