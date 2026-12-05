import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SecondsInput } from '../seconds-input'

jest.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) =>
    ns ? `${ns}.${key}` : key,
}))

describe('SecondsInput', () => {
  it('renders with an accessible visible label and placeholder', () => {
    render(<SecondsInput value={0} onChange={jest.fn()} />)
    expect(
      screen.getByLabelText('COMPONENTS.seconds-input.label.string')
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('COMPONENTS.seconds-input.placeholder.string')
    ).toBeInTheDocument()
  })

  it('emits onChange with the typed value', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<SecondsInput value={0} onChange={onChange} />)
    await user.type(screen.getByRole('textbox'), '42')
    expect(onChange).toHaveBeenLastCalledWith(42)
  })

  it('does NOT emit onChange when the field is cleared (no accidental 0)', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<SecondsInput value={0} onChange={onChange} />)
    const input = screen.getByRole('textbox')
    await user.type(input, '42')
    onChange.mockClear()
    await user.clear(input)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ignores non-numeric characters', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<SecondsInput value={0} onChange={onChange} />)
    const input = screen.getByRole('textbox')
    await user.type(input, '12abc')
    expect(onChange).toHaveBeenLastCalledWith(12)
    expect(input).toHaveValue('12')
  })

  it('clamps out-of-range values on blur', async () => {
    const user = userEvent.setup()
    const onChange = jest.fn()
    render(<SecondsInput value={0} onChange={onChange} />)
    const input = screen.getByRole('textbox')
    await user.type(input, '9999')
    // only in-range prefixes are committed live; the out-of-range draft is not
    expect(onChange).not.toHaveBeenCalledWith(999)
    expect(onChange).not.toHaveBeenCalledWith(9999)
    await user.tab()
    expect(onChange).toHaveBeenLastCalledWith(500)
    expect(input).toHaveValue('500')
  })
})
