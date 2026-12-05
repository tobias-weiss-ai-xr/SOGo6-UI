import '@testing-library/jest-dom'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TaskCompleteCheckbox from '../task-complete-checkbox'

describe('TaskCompleteCheckbox', () => {
  it('takes its accessible name from the label prop', () => {
    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={jest.fn().mockResolvedValue(undefined)}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    expect(button).toHaveAttribute('aria-label', 'My task')
    // The decorative icon must not leak into the accessible name.
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('keeps the 18px visual but expands the tap target', () => {
    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={jest.fn().mockResolvedValue(undefined)}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })

    // Visual size stays as designed ...
    expect(button.className).toContain('h-[18px]')
    expect(button.className).toContain('w-[18px]')
    // ... while an invisible pseudo element widens the effective hit area.
    expect(button.className).toContain('relative')
    expect(button.className).toContain('after:absolute')
    expect(button.className).toContain('after:-inset-2')
  })

  it('toggles optimistically and calls onToggle', async () => {
    const user = userEvent.setup()
    const onToggle = jest.fn().mockResolvedValue(undefined)

    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={onToggle}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    expect(button).toHaveAttribute('aria-checked', 'false')

    await user.click(button)

    expect(button).toHaveAttribute('aria-checked', 'true')
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('toggles with Space and Enter', async () => {
    const user = userEvent.setup()
    const onToggle = jest.fn().mockResolvedValue(undefined)

    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={onToggle}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })

    button.focus()
    await user.keyboard(' ')
    expect(button).toHaveAttribute('aria-checked', 'true')
    expect(onToggle).toHaveBeenCalledTimes(1)

    button.focus()
    await user.keyboard('{Enter}')
    expect(button).toHaveAttribute('aria-checked', 'false')
    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it('announces the new state in a polite live region', async () => {
    const user = userEvent.setup()
    const onToggle = jest.fn().mockResolvedValue(undefined)

    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={onToggle}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    const liveRegion = screen.getByRole('status')

    expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    expect(liveRegion).toBeEmptyDOMElement()

    await user.click(button)

    expect(screen.getByRole('status')).toHaveTextContent('My task, completed')

    await user.click(button)

    expect(screen.getByRole('status')).toHaveTextContent(
      'My task, incomplete'
    )
  })

  it('announces the state only once while the toggle is pending', async () => {
    const user = userEvent.setup()
    let resolveToggle: () => void = () => {}
    const onToggle = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveToggle = resolve
        })
    )

    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={onToggle}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    await user.click(button)

    // Pending is exposed through aria-busy, not through a second message.
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(screen.getAllByRole('status')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('My task, completed')

    await act(async () => {
      resolveToggle()
    })

    expect(button).toHaveAttribute('aria-busy', 'false')
    expect(screen.getByRole('status')).toHaveTextContent('My task, completed')
  })

  it('reverts on error and announces the failure', async () => {
    const user = userEvent.setup()
    const onToggle = jest.fn().mockRejectedValue(new Error('fail'))

    render(
      <TaskCompleteCheckbox
        completed={false}
        label="My task"
        onToggle={onToggle}
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    await user.click(button)

    expect(button).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('status')).toHaveTextContent(
      'My task could not be marked as completed'
    )
    expect(button).toHaveAttribute('aria-busy', 'false')
  })

  it('does not toggle or announce when disabled by the caller', async () => {
    const user = userEvent.setup()
    const onToggle = jest.fn().mockResolvedValue(undefined)

    render(
      <TaskCompleteCheckbox
        completed
        label="My task"
        onToggle={onToggle}
        disabled
      />
    )

    const button = screen.getByRole('checkbox', { name: 'My task' })
    expect(button).toBeDisabled()

    await user.click(button)

    expect(onToggle).not.toHaveBeenCalled()
    expect(button).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
