'use client'

import { AlertTriangle } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { JSX } from 'react'
import { useEffect, useState } from 'react'

export interface LoginOfflineBannerProps {
  visible: boolean
}

/**
 * Banner shown on the login page when offline.
 * Uses a simpler layout than the general offline banner.
 */
export function LoginOfflineBanner({
  visible,
}: LoginOfflineBannerProps): JSX.Element | null {
  const t = useTranslations()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0)
    return () => clearTimeout(timer)
  }, [])

  if (!mounted || !visible) return null

  return (
    <div className="flex items-center gap-2 rounded-md border border-yellow-200 bg-yellow-50 p-3 text-yellow-600 dark:border-yellow-800 dark:bg-yellow-900/20">
      <AlertTriangle className="h-4 w-4" />
      <span className="text-sm">{t('Login.offlineNotice')}</span>
    </div>
  )
}
