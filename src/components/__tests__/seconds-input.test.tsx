import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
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

  it('clamps out-of-range values on blur (via a controlled parent)', async () => {
    const user = userEvent.setup()
    const committedValues: number[] = []
    function ControlledWrapper() {
      const [v, setV] = useState(0)
      return (
        <SecondsInput
          value={v}
          onChange={(next) => {
            committedValues.push(next)
            setV(next)
          }}
        />
      )
    }
    render(<ControlledWrapper />)
    const input = screen.getByRole('textbox')
    await user.type(input, '9999')
    // only in-range prefixes (9, 99) are committed live; the out-of-range
    // draft itself is never emitted
    expect(committedValues).not.toContain(999)
    expect(committedValues).not.toContain(9999)
    await user.tab()
    // blur clamps 9999 → 500 and the controlled parent reflects it
    await waitFor(() => expect(input).toHaveValue('500'))
  })
})
