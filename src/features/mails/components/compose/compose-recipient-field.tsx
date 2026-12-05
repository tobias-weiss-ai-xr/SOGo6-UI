'use client'

import InputWithTags from '@/components/ui/inputs/input-with-tags'
import { useRecipientSuggestions } from '@/features/address_books/hooks/use-recipient-suggestions'
import { cn } from '@/lib/utils'
import { Loader2, UserPlus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'

type RecipientTag = { id: string; value: string }

type ComposeRecipientFieldProps = {
  tags: RecipientTag[]
  remove: (index: number) => void
  handleAdd: (value: string) => void
  name: string
  placeholder: string
  disabled?: boolean
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ComposeRecipientField: React.FC<ComposeRecipientFieldProps> = ({
  tags,
  remove,
  handleAdd,
  name,
  placeholder,
  disabled,
}) => {
  const t = useTranslations('COMPOSE')
  const listboxId = useId()
  const [draft, setDraft] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [open, setOpen] = useState(false)
  const [activeEmail, setActiveEmail] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const listboxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(draft.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [draft])

  const { suggestions, isFetching } = useRecipientSuggestions(debouncedQ)

  const filteredSuggestions = useMemo(
    () =>
      suggestions.filter(
        (suggestion) =>
          !tags.some(
            (tag) => tag.value.toLowerCase() === suggestion.email.toLowerCase()
          )
      ),
    [suggestions, tags]
  )

  const directAddAvailable =
    EMAIL_RE.test(debouncedQ) &&
    !tags.some(
      (tag) => tag.value.toLowerCase() === debouncedQ.toLowerCase()
    ) &&
    !filteredSuggestions.some(
      (suggestion) =>
        suggestion.email.toLowerCase() === debouncedQ.toLowerCase()
    )

  const showPanel =
    open &&
    debouncedQ.length >= 2 &&
    (filteredSuggestions.length > 0 || directAddAvailable)

  useEffect(() => {
    const dismissWhenLeavingField = (target: EventTarget | null) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(target as Node)
      ) {
        setOpen(false)
      }
    }
    const onDocumentMouseDown = (event: MouseEvent) =>
      dismissWhenLeavingField(event.target)
    // Keyboard focus travelling outside the field (for example `Tab` to the
    // subject input) dismisses the panel as well, while focus moving onto a
    // suggestion row keeps it open.
    const onDocumentFocusIn = (event: FocusEvent) =>
      dismissWhenLeavingField(event.target)
    document.addEventListener('mousedown', onDocumentMouseDown)
    document.addEventListener('focusin', onDocumentFocusIn)
    return () => {
      document.removeEventListener('mousedown', onDocumentMouseDown)
      document.removeEventListener('focusin', onDocumentFocusIn)
    }
  }, [])

  const pickSuggestion = (email: string) => {
    handleAdd(email)
    setDraft('')
    setActiveEmail(null)
    setOpen(false)
  }

  const commitDraft = () => {
    if (draft.trim() && EMAIL_RE.test(draft.trim())) {
      handleAdd(draft.trim())
      setDraft('')
    }
  }

  const renderOption = (
    email: string,
    content: React.ReactNode,
    className?: string
  ) => (
    <button
      key={email}
      type="button"
      role="option"
      aria-selected={activeEmail === email}
      className={cn(
        'text-foreground hover:bg-muted/70 focus-visible:bg-muted/70 flex w-full items-center gap-3 px-3 py-2 text-left text-sm',
        className
      )}
      // Pointer users must keep the focus (and therefore the typed value) on
      // the input, so only the focus move is cancelled. Selection itself
      // happens on click, which is what keyboard (Enter/Space) and assistive
      // technology activation dispatches as well.
      onMouseDown={(event) => event.preventDefault()}
      onFocus={() => setActiveEmail(email)}
      onClick={() => pickSuggestion(email)}
    >
      {content}
    </button>
  )

  return (
    <div ref={containerRef} className="relative">
      <InputWithTags
        tags={tags}
        remove={remove}
        handleAdd={(value) => {
          handleAdd(value)
          setDraft('')
          setOpen(false)
        }}
        name={name}
        placeholder={placeholder}
        disabled={disabled}
        value={draft}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={showPanel ? listboxId : undefined}
        onChange={(event) => {
          setDraft(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={(event) => {
          const next: Node | null = event.relatedTarget
          const focusMovesIntoListbox = Boolean(
            (next && listboxRef.current?.contains(next)) ||
              listboxRef.current?.contains(document.activeElement)
          )
          // Activating a suggestion row adds the address itself: nothing to
          // commit, and the panel has to stay open for that activation.
          if (focusMovesIntoListbox) return
          // The typed value is offered as a row of the listbox: activating it
          // adds the address, so it must not be committed as well.
          if (!showPanel || !directAddAvailable) commitDraft()
          // Another control of the field took the focus (for instance the
          // remove button of a chip): dismiss the suggestions.
          if (next && containerRef.current?.contains(next)) setOpen(false)
        }}
      />

      {showPanel && (
        <div className="border-border bg-popover absolute z-50 mt-1 w-full overflow-hidden rounded-lg border shadow-lg">
          {isFetching && (
            <div
              role="status"
              className="text-muted-foreground flex items-center gap-2 px-3 py-2 text-sm"
            >
              <Loader2 className="h-4 w-4 animate-spin" />
              {t('recipient_search.loading.string')}
            </div>
          )}
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={t('recipient_search.suggestions.string')}
            className="max-h-60 overflow-y-auto"
            onBlur={(event) => {
              const next: Node | null = event.relatedTarget
              // Focus leaving the suggestions: keep the typed address when the
              // user comes back to the input, commit it when the field is left.
              if (next && containerRef.current?.contains(next)) return
              commitDraft()
            }}
          >
            {filteredSuggestions.map((suggestion) =>
              renderOption(
                suggestion.email,
                <>
                  <UserPlus className="text-muted-foreground h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {suggestion.name ?? suggestion.email}
                    </span>
                    {suggestion.name && (
                      <span className="text-muted-foreground block truncate text-xs">
                        {suggestion.email}
                      </span>
                    )}
                  </span>
                </>
              )
            )}
            {directAddAvailable &&
              renderOption(
                debouncedQ,
                <>
                  <UserPlus className="h-4 w-4 shrink-0" />
                  {t('recipient_search.add_direct.string', {
                    email: debouncedQ,
                  })}
                </>,
                'text-muted-foreground border-border border-t'
              )}
          </div>
        </div>
      )}
    </div>
  )
}

export default ComposeRecipientField
