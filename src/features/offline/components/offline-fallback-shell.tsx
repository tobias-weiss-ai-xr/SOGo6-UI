'use client'

import Link from 'next/link'
import type { JSX } from 'react'
import { ReactNode } from 'react'

export interface OfflineFallbackShellProps {
  children: ReactNode
}

/**
 * Generic layout shell used by all offline pages (none of which use next-intl).
 * All copy must therefore be in English with language overrides in locale.
 */
export default function OfflineFallbackShell({
  children,
}: OfflineFallbackShellProps): JSX.Element {
  return (
    <html lang="en">
      <body className="bg-background flex min-h-svh items-center justify-center p-8">
        <div className="flex flex-col items-center gap-4 text-center">
          {children}
        </div>
        <footer className="text-muted-foreground fixed bottom-8 left-8 text-sm">
          <Link
            href="https://sogo6.contextual-intelligence.org"
            className="text-primary inline-flex items-center gap-2"
          >
            {/* prettier-ignore */}
            {'roll your own groupware ->'}
          </Link>
        </footer>
      </body>
    </html>
  )
}
