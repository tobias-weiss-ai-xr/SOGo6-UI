import { render, screen } from '@testing-library/react'
import ColorContainer from '../color-container'

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    key === 'choose-color' ? 'Choose color' : key,
}))
jest.mock('../color-box', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}))
jest.mock('../color-panel', () => ({
  __esModule: true,
  default: () => <div data-testid="color-panel" />,
}))

describe('ColorContainer', () => {
  it('renders an icon-sized (36px) round trigger with an accessible name, matching sibling icon buttons', () => {
    render(
      <ColorContainer
        initialColor="#ef4444"
        onColorChange={jest.fn()}
        containerId="c1"
      />
    )
    const trigger = screen.getByRole('button', { name: 'Choose color' })
    expect(trigger).toHaveClass('h-9', 'w-9', 'rounded-full')
  })
})
