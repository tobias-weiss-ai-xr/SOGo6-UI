import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AppHeader from '../app-header'

// Mock the hooks and components used by AppHeader
const mockUseIsMobile = jest.fn()
const mockUsePathname = jest.fn()

// Localized strings the header resolves through the HEADER namespace
const mockTranslations: Record<string, string> = {
  'currentModule.mail.string': 'Mail',
  'currentModule.addressBooks.string': 'Address Books',
  'currentModule.calendars.string': 'Calendars',
  'currentModule.tasks.string': 'Tasks',
  'admin.panel.string': 'Administrator Panel',
}

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => mockTranslations[key] || key,
}))

jest.mock('@/hooks/use-mobile', () => ({
  useIsMobile: () => mockUseIsMobile(),
}))

jest.mock('@/lib/i18n/navigation', () => ({
  usePathname: () => mockUsePathname(),
  useRouter: jest.fn(),
  Link: ({ children, href }: any) => <a href={href}>{children}</a>,
}))

jest.mock('@/features/mails/components/mails-search', () => ({
  __esModule: true,
  default: () => <div data-testid="mails-search">Mails Search</div>,
}))

jest.mock('@/features/address_books/components/contacts-search', () => ({
  __esModule: true,
  default: () => <div data-testid="contacts-search">Contacts Search</div>,
}))

jest.mock('@/features/calendars/components/calendar-events-search', () => ({
  __esModule: true,
  default: () => (
    <div data-testid="calendar-events-search">Calendar Events Search</div>
  ),
}))

jest.mock('@/features/tasks/components/tasks-search', () => ({
  __esModule: true,
  default: () => <div data-testid="tasks-search">Tasks Search</div>,
}))

jest.mock('../ui/header-dropdown', () => {
  return function HeaderDropdown() {
    return <div data-testid="header-dropdown">Header Dropdown</div>
  }
})

jest.mock('../ui/sidebar', () => ({
  SidebarTrigger: () => (
    <div data-testid="sidebar-trigger">Sidebar Trigger</div>
  ),
}))

describe('AppHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUsePathname.mockReturnValue('/u/inbox')
  })

  it('should render the header with basic structure', () => {
    mockUseIsMobile.mockReturnValue(false)

    render(<AppHeader />)

    // Check that the header element exists
    const header = screen.getByRole('banner')
    expect(header).toBeInTheDocument()
    expect(header).toHaveClass(
      'bg-header',
      'text-header-foreground',
      'top-0',
      'right-0',
      'left-0',
      'z-10',
      'flex',
      'h-12'
    )
  })

  it('should render mails search on inbox route', () => {
    mockUseIsMobile.mockReturnValue(false)

    render(<AppHeader />)

    expect(screen.getByTestId('mails-search')).toBeInTheDocument()
    expect(screen.getByText('Mails Search')).toBeInTheDocument()
  })

  it('should render calendar events search on calendars route', () => {
    mockUseIsMobile.mockReturnValue(false)
    mockUsePathname.mockReturnValue('/calendars')

    render(<AppHeader />)

    expect(screen.getByTestId('calendar-events-search')).toBeInTheDocument()
    expect(screen.queryByTestId('mails-search')).not.toBeInTheDocument()
  })

  it('should render HeaderDropdown component', () => {
    mockUseIsMobile.mockReturnValue(false)

    render(<AppHeader />)

    expect(screen.getByTestId('header-dropdown')).toBeInTheDocument()
    expect(screen.getByText('Header Dropdown')).toBeInTheDocument()
  })

  it('should show SidebarTrigger when on mobile', () => {
    mockUseIsMobile.mockReturnValue(true)

    render(<AppHeader />)

    expect(screen.getByTestId('sidebar-trigger')).toBeInTheDocument()
    expect(screen.getByText('Sidebar Trigger')).toBeInTheDocument()
  })

  it('should not show SidebarTrigger when not on mobile', () => {
    mockUseIsMobile.mockReturnValue(false)

    render(<AppHeader />)

    expect(screen.queryByTestId('sidebar-trigger')).not.toBeInTheDocument()
    expect(screen.queryByText('Sidebar Trigger')).not.toBeInTheDocument()
  })

  it('should have correct layout structure', () => {
    mockUseIsMobile.mockReturnValue(false)

    render(<AppHeader />)

    // Check search container has correct classes
    const searchContainer = screen.getByTestId('mails-search').parentElement
    expect(searchContainer).toHaveClass('min-w-0', 'flex-1')

    // Check header dropdown container has correct classes
    const dropdownContainer =
      screen.getByTestId('header-dropdown').parentElement
    expect(dropdownContainer).toHaveClass('mr-3', 'shrink-0')
  })

  describe('responsive behavior', () => {
    it('should adapt layout for mobile devices', () => {
      mockUseIsMobile.mockReturnValue(true)

      render(<AppHeader />)

      // Should show sidebar trigger on mobile
      expect(screen.getByTestId('sidebar-trigger')).toBeInTheDocument()

      // Should still show search and dropdown
      expect(screen.getByTestId('mails-search')).toBeInTheDocument()
      expect(screen.getByTestId('header-dropdown')).toBeInTheDocument()
    })

    it('should adapt layout for desktop devices', () => {
      mockUseIsMobile.mockReturnValue(false)

      render(<AppHeader />)

      // Should not show sidebar trigger on desktop
      expect(screen.queryByTestId('sidebar-trigger')).not.toBeInTheDocument()

      // Should still show search and dropdown
      expect(screen.getByTestId('mails-search')).toBeInTheDocument()
      expect(screen.getByTestId('header-dropdown')).toBeInTheDocument()
    })
  })

  describe('accessibility', () => {
    it('should use semantic header element', () => {
      mockUseIsMobile.mockReturnValue(false)

      render(<AppHeader />)

      const header = screen.getByRole('banner')
      expect(header.tagName).toBe('HEADER')
    })

    it('should have proper structure for screen readers', () => {
      mockUseIsMobile.mockReturnValue(false)

      render(<AppHeader />)

      // The header should be identifiable by screen readers
      expect(screen.getByRole('banner')).toBeInTheDocument()
    })
  })

  describe('styling', () => {
    it('should have all required CSS classes', () => {
      mockUseIsMobile.mockReturnValue(false)

      render(<AppHeader />)

      const header = screen.getByRole('banner')

      // Check for all the expected classes
      const expectedClasses = [
        'bg-header',
        'text-header-foreground',
        'top-0',
        'right-0',
        'left-0',
        'z-10',
        'flex',
        'h-12',
        'shrink-0',
        'items-center',
        'justify-between',
        'gap-2',
      ]

      expectedClasses.forEach((className) => {
        expect(header).toHaveClass(className)
      })
    })

    it('should have transition classes for animations', () => {
      mockUseIsMobile.mockReturnValue(false)

      render(<AppHeader />)

      const header = screen.getByRole('banner')
      expect(header).toHaveClass('transition-[width,height]', 'ease-linear')
    })
  })

  describe('current module cue (a11y)', () => {
    it('should render a current-module cue on a well-known module route', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/u/inbox')

      render(<AppHeader />)

      const liveRegion = screen.getByRole('status')
      expect(liveRegion).toBeInTheDocument()
      expect(within(liveRegion).getByText('Mail')).toBeInTheDocument()
    })

    it.each([
      ['/address_books', 'contacts-search', 'Address Books'],
      ['/calendars', 'calendar-events-search', 'Calendars'],
      ['/tasks', 'tasks-search', 'Tasks'],
    ])(
      'should render a current-module cue on %s',
      (route, searchId, expectedCue) => {
        mockUseIsMobile.mockReturnValue(false)
        mockUsePathname.mockReturnValue(route)

        render(<AppHeader />)

        expect(screen.getByTestId(searchId)).toBeInTheDocument()
        expect(within(screen.getByRole('status')).getByText(expectedCue)).toBeInTheDocument()
      }
    )

    it('should render a cue on the admin panel route where no search renders', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/admin_panel/users')

      render(<AppHeader />)

      expect(screen.queryByTestId('mails-search')).not.toBeInTheDocument()
      expect(within(screen.getByRole('status')).getByText('Administrator Panel')).toBeInTheDocument()
    })

    it('should render no cue on routes without a module section', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/portal')

      render(<AppHeader />)

      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })

    it('should expose the cue as a polite live region', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/calendars')

      render(<AppHeader />)

      const liveRegion = screen.getByRole('status')
      expect(liveRegion).toHaveAttribute('aria-live', 'polite')
    })

    it('should keep the cue programmatically hidden from the visual layout', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/u/inbox')

      render(<AppHeader />)

      const cue = within(screen.getByRole('status')).getByText('Mail')

      // VisuallyHidden markup — hidden visually, still exposed to AT
      expect(cue.tagName).toBe('SPAN')
      expect(cue).toHaveClass('visually-hidden')
      expect(cue).toHaveAttribute('aria-hidden', 'false')
      expect(cue).not.toHaveAttribute('tabindex')
      expect(cue).toHaveStyle({
        position: 'absolute',
        width: '1px',
        height: '1px',
        margin: '-1px',
        overflow: 'hidden',
      })
    })

    it('should not add a tab stop for the hidden cue', async () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/u/inbox')
      const user = userEvent.setup()

      render(<AppHeader />)

      await user.tab()

      // Nothing in the header is focusable, so focus stays on the document
      // body instead of landing on the hidden cue.
      expect(document.body).toHaveFocus()
    })

    it('should update the announced module when the section changes', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/u/inbox')

      const { rerender } = render(<AppHeader />)

      expect(within(screen.getByRole('status')).getByText('Mail')).toBeInTheDocument()

      mockUsePathname.mockReturnValue('/calendars')
      rerender(<AppHeader />)

      expect(within(screen.getByRole('status')).getByText('Calendars')).toBeInTheDocument()
      expect(within(screen.getByRole('status')).queryByText('Mail')).not.toBeInTheDocument()
      expect(screen.getByTestId('calendar-events-search')).toBeInTheDocument()
    })
  })

  describe('header landmark regression', () => {
    it('should keep rendering its children inside the banner landmark', () => {
      mockUseIsMobile.mockReturnValue(true)
      mockUsePathname.mockReturnValue('/u/inbox')

      render(<AppHeader />)

      const banner = screen.getByRole('banner')
      expect(banner.tagName).toBe('HEADER')
      expect(within(banner).getByTestId('sidebar-trigger')).toBeInTheDocument()
      expect(within(banner).getByTestId('mails-search')).toBeInTheDocument()
      expect(within(banner).getByTestId('header-dropdown')).toBeInTheDocument()
      expect(within(banner).getByRole('status')).toBeInTheDocument()
    })

    it('should keep the search swap container styling with the cue present', () => {
      mockUseIsMobile.mockReturnValue(false)
      mockUsePathname.mockReturnValue('/u/inbox')

      render(<AppHeader />)

      const searchContainer = screen.getByTestId('mails-search').parentElement
      expect(searchContainer).toHaveClass('min-w-0', 'flex-1')
      expect(within(searchContainer as HTMLElement).getByRole('status')).toBeInTheDocument()
    })
  })
})
