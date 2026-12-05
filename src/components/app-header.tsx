'use client'
import { VisuallyHidden } from '@/components/a11y/VisuallyHidden'
import ContactsSearch from '@/features/address_books/components/contacts-search'
import CalendarEventsSearch from '@/features/calendars/components/calendar-events-search'
import MailsSearch from '@/features/mails/components/mails-search'
import TasksSearch from '@/features/tasks/components/tasks-search'
import { useIsMobile } from '@/hooks/use-mobile'
import { usePathname } from '@/lib/i18n/navigation'
import { cn } from '@/lib/utils'
import { useTranslations } from 'next-intl'
import React, { memo } from 'react'
import HeaderDropdown from './ui/header-dropdown'
import { SidebarTrigger } from './ui/sidebar'

/**
 * HEADER message keys naming the module the header currently belongs to.
 * Rendered visually hidden (see below) so screen readers get a cue about the
 * active section, including on routes where none of the module searches
 * render (e.g. the admin panel, which previously left the header blank).
 * The admin panel deliberately reuses the existing HEADER.admin.panel key.
 */
const HEADER_MODULE_LABEL_KEYS = {
  mail: 'currentModule.mail.string',
  addressBooks: 'currentModule.addressBooks.string',
  calendars: 'currentModule.calendars.string',
  tasks: 'currentModule.tasks.string',
  admin: 'admin.panel.string',
} as const

type HeaderModule = keyof typeof HEADER_MODULE_LABEL_KEYS

/**
 * Global application header.
 *
 * A11y audit notes (kept here on purpose — see the task audit):
 * - Landmark: the app renders exactly one <header> (banner) landmark, so an
 *   explicit accessible name is not required and would add noise. If a second
 *   banner is ever introduced, label this one with a localized HEADER key so
 *   the landmarks stay distinguishable.
 * - Module swap: the module-specific searches below are swapped on
 *   navigation, which silently replaces the content under a screen reader
 *   user's cursor. The swap is therefore mirrored by a visually hidden,
 *   polite live region (role="status") that announces the new module.
 * - Routes outside the four module prefixes and /admin_panel (portal,
 *   user_settings, ...) intentionally render no module cue, because the header
 *   carries no module-specific content there.
 */
const AppHeader: React.FC = () => {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const t = useTranslations('HEADER')
  const showMailSearch = pathname.startsWith('/u/')
  const showAddressBookSearch = pathname.startsWith('/address_books')
  const showCalendarsSearch = pathname.startsWith('/calendars')
  const showTasksSearch = pathname.startsWith('/tasks')

  const activeModule: HeaderModule | null = showMailSearch
    ? 'mail'
    : showAddressBookSearch
      ? 'addressBooks'
      : showCalendarsSearch
        ? 'calendars'
        : showTasksSearch
          ? 'tasks'
          : pathname.startsWith('/admin_panel')
            ? 'admin'
            : null

  return (
    <header className="bg-header text-header-foreground top-0 right-0 left-0 z-10 flex h-12 shrink-0 items-center justify-between gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
      <div
        className={cn('flex items-center gap-2 ml-3', isMobile ? 'w-full' : 'w-1/2')}
      >
        {isMobile && <SidebarTrigger />}
        <div className="min-w-0 flex-1">
          {activeModule && (
            <div role="status" aria-live="polite">
              <VisuallyHidden>
                {t(HEADER_MODULE_LABEL_KEYS[activeModule])}
              </VisuallyHidden>
            </div>
          )}
          {showMailSearch && <MailsSearch />}
          {showAddressBookSearch && <ContactsSearch />}
          {showCalendarsSearch && <CalendarEventsSearch />}
          {showTasksSearch && <TasksSearch />}
        </div>
      </div>
      {!showMailSearch &&
        !showAddressBookSearch &&
        !showCalendarsSearch &&
        !showTasksSearch && <div className="ml-2 min-w-0 flex-1" />}
      <div className="mr-3 shrink-0">
        <HeaderDropdown />
      </div>
    </header>
  )
}

export default memo(AppHeader, (prev, next) => prev === next)
