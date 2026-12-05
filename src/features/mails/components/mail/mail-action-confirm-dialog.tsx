'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef } from 'react'

export type MailActionConfirmVariant = 'delete' | 'spam' | 'ham'

type MailActionConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant: MailActionConfirmVariant
  isLoading?: boolean
  onConfirm: () => void
}

const VARIANT_KEY: Record<
  MailActionConfirmVariant,
  'delete_confirm' | 'spam_confirm' | 'ham_confirm'
> = {
  delete: 'delete_confirm',
  spam: 'spam_confirm',
  ham: 'ham_confirm',
}

export function MailActionConfirmDialog({
  open,
  onOpenChange,
  variant,
  isLoading = false,
  onConfirm,
}: MailActionConfirmDialogProps) {
  const t = useTranslations('MAILS_COMMONS.mail_display.action-bar')
  const key = VARIANT_KEY[variant]
  const cancelRef = useRef<HTMLButtonElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  /**
   * Turning the confirm button disabled while it holds the focus makes the
   * browser drop focus back to the page, which would also open a hole in the
   * focus trap. Keep the focus on the dialog itself for the whole request.
   */
  useEffect(() => {
    if (isLoading) contentRef.current?.focus()
  }, [isLoading])

  /**
   * Dismissing the dialog while the action is already in flight leaves the
   * caller in an ambiguous state (the request keeps running but the user has
   * no feedback left on screen), so every dismiss path is blocked while
   * `isLoading` is true. The caller can still close it programmatically by
   * flipping `open` once the request settles.
   */
  const blockDismissal = useCallback(
    (event: Event) => {
      if (isLoading) event.preventDefault()
    },
    [isLoading]
  )

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (isLoading && !next) return
      onOpenChange(next)
    },
    [isLoading, onOpenChange]
  )

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent
        ref={contentRef}
        aria-busy={isLoading}
        onEscapeKeyDown={blockDismissal}
        // NOTE: onInteractOutside/onPointerDownOutside are intentionally
        // omitted — AlertDialogContentProps (Radix 1.1.15) drops them and
        // AlertDialog hard-blocks outside dismissal by design.
        onOpenAutoFocus={(event) => {
          // Radix focuses the first tabbable element of the dialog. Keep that
          // away from the destructive confirm button by focusing Cancel
          // explicitly; while loading Cancel is disabled, so let Radix fall
          // back to the dialog itself instead.
          const cancel = cancelRef.current
          if (cancel && !cancel.disabled) {
            event.preventDefault()
            cancel.focus()
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t(`${key}.title.string`)}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(`${key}.message.string`)}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} disabled={isLoading}>
            {t(`${key}.cancel.string`)}
          </AlertDialogCancel>
          <AlertDialogAction
            className={
              variant === 'delete'
                ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                : undefined
            }
            aria-busy={isLoading}
            disabled={isLoading}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
          >
            {/* The label stays visible next to the spinner so the button keeps
                an accessible name while the action is pending. */}
            {isLoading ? (
              <Loader2
                className="h-4 w-4 animate-spin"
                aria-hidden="true"
                data-testid="confirm-spinner"
              />
            ) : null}
            {t(`${key}.confirm.string`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
