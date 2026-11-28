'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useComposeAttachmentUpload } from '@/features/mails/hooks/use-compose-attachment-upload'
import { useComposeDraftPersistence } from '@/features/mails/hooks/use-compose-draft-persistence'
import { useComposeFloatingWindowState } from '@/features/mails/hooks/use-compose-floating-window-state'
import { useComposeSend } from '@/features/mails/hooks/use-compose-send'
import { useExchangeNextcloudTokenMutation } from '@/features/mails/store/nextcloud-api'
import { useExchangeOpenCloudTokenMutation } from '@/features/mails/store/opencloud-api'
import { useProfile } from '@/features/user-profile'
import { useIsMobile } from '@/hooks/use-mobile'
import { useAppDispatch, useAppSelector } from '@/lib/redux/hooks'
import { cn } from '@/lib/utils'
import { motion } from 'framer-motion'
import { Paperclip } from 'lucide-react'
import { useTranslations } from 'next-intl'
import React from 'react'
import { toast } from 'sonner'
import { setActiveDraft } from '../../store'
import { selectDraftData } from '../../store/mail-compose-selectors'
import {
  addAttachment,
  setPendingInsert,
  setSendAt,
  updateSubject,
} from '../../store/mail-compose-slice'
import { resolveComposeAccountId } from '../../utils/resolve-compose-account-id'
import CustomEditor from './compose'
import ComposeAttachmentList from './compose-attachment-list'
import ComposeHeader from './compose-header'
import ComposeSendAlerts from './compose-send-alerts'
import ComposeToolbar from './compose-toolbar'
import ComposeWindowHeader from './compose-window-header'
import styles from './compose.module.css'
import { OpenCloudPicker } from './opencloud-picker'
import ScheduleSendPicker from './schedule-send-picker'

interface FloatingComposeProps {
  draftId: string
  /** Render as a full-page form (SOGo5-classic) instead of a floating window */
  fullPage?: boolean
}

export const FloatingCompose: React.FC<FloatingComposeProps> = ({
  draftId,
  fullPage = false,
}) => {
  const t = useTranslations('COMPOSE')
  const isMobile = useIsMobile()
  const dispatch = useAppDispatch()

  const {
    draft,
    mailKey,
    subject,
    selectedPriority,
    requestReadReceipt,
    signMessage,
    encryptMessage,
    isPlainText,
    selectedIdentity,
    toRecipients,
    ccRecipients,
    bccRecipients,
    body,
    isDirty,
    attachments,
    sendAt,
  } = useAppSelector(selectDraftData(draftId))

  const activeDraftId = useAppSelector(
    (state) => state.mailCompose.activeDraftId
  )
  const isActive = activeDraftId === draftId

  const {
    uiSettings,
    jitsiLinkEnabled,
    jitsiBaseUrl,
    mainAccount,
    externalAccounts,
    sharedMailboxAccounts,
  } = useProfile()

  const accountId = React.useMemo(
    () =>
      resolveComposeAccountId(
        selectedIdentity?.mail,
        mainAccount,
        externalAccounts,
        sharedMailboxAccounts
      ),
    [
      selectedIdentity?.mail,
      mainAccount,
      externalAccounts,
      sharedMailboxAccounts,
    ]
  )

  const SOGO_D_MAIL_DRAFT_AUTOSAVE = uiSettings?.SOGO_D_MAIL_DRAFT_AUTOSAVE

  const {
    fileInputRef,
    isDragOver,
    isUploading,
    processFiles,
    handleAttachmentClick,
    handleFileChange,
    handleDragEnter,
    handleDragLeave,
    handleDragOver,
    handleDrop,
  } = useComposeAttachmentUpload({ draftId, accountId, mailKey })

  const {
    isMinimized,
    isMaximized,
    dragControls,
    x,
    handleMinimize,
    handleRestore,
    handleMaximize,
    containerClasses,
    showMinimized,
    isDraggable,
  } = useComposeFloatingWindowState({ isMobile, isActive })

  const mailFields = {
    selectedIdentity,
    toRecipients,
    ccRecipients,
    bccRecipients,
    subject,
    body,
    requestReadReceipt,
    signMessage,
    encryptMessage,
    selectedPriority,
    isPlainText,
    sendAt,
  }

  const {
    isSending,
    handleSend,
    handleConfirmSendAnyway,
    showNoRecipientAlert,
    setShowNoRecipientAlert,
    emptyContentAlert,
    setEmptyContentAlert,
  } = useComposeSend({ draftId, accountId, mailKey, ...mailFields })

  const { handleClose, handleDiscardDraft } = useComposeDraftPersistence({
    draftId,
    accountId,
    mailKey,
    isActive,
    isMinimized,
    isDirty,
    hasDraft: !!draft,
    isSending,
    isUploading,
    autosaveIntervalMs: SOGO_D_MAIL_DRAFT_AUTOSAVE
      ? SOGO_D_MAIL_DRAFT_AUTOSAVE * 1000
      : 5000,
    ...mailFields,
  })

  const [openCloudPickerOpen, setOpenCloudPickerOpen] = React.useState(false)
  const [openCloudAccessToken, setOpenCloudAccessToken] = React.useState<
    string | null
  >(null)
  const [exchangeToken] = useExchangeOpenCloudTokenMutation()

  // Open OpenCloud picker and exchange token
  const handleOpenCloudAttachment = async () => {
    try {
      const result = await exchangeToken({
        scopes: ['files.read', 'files.write'],
      })
      if ('data' in result && result.data?.access_token) {
        setOpenCloudAccessToken(result.data.access_token)
        setOpenCloudPickerOpen(true)
      } else {
        toast.error(t('opencloud_error.string'))
      }
    } catch {
      toast.error(t('opencloud_error.string'))
    }
  }

  // Open Nextcloud picker and exchange token
  const [nextcloudPickerOpen, setNextcloudPickerOpen] = React.useState(false)
  const [nextcloudAccessToken, setNextcloudAccessToken] = React.useState<
    string | null
  >(null)
  const [exchangeNextcloudToken] = useExchangeNextcloudTokenMutation()

  const handleNextcloudAttachment = async () => {
    try {
      const result = await exchangeNextcloudToken({
        scopes: ['files.read', 'files.write'],
      })
      // Server may wrap the token in a create_api_base_response envelope
      // ({ data: { access_token } }) or return it directly ({ access_token }).
      const data = result.data as unknown as
        | { data?: { access_token?: string }; access_token?: string }
        | undefined
      const tok = data?.data?.access_token ?? data?.access_token
      if ('data' in result && tok) {
        setNextcloudAccessToken(tok)
        setNextcloudPickerOpen(true)
      } else {
        toast.error(t('opencloud_error.string'))
      }
    } catch {
      toast.error(t('opencloud_error.string'))
    }
  }

  // Handle Nextcloud file selection: bytes are attached like a local file.
  const handleNextcloudFileSelect = async (file: {
    file_path: string
    action: string
    file?: File
  }) => {
    setNextcloudPickerOpen(false)
    setNextcloudAccessToken(null)
    if (file.file) {
      await processFiles([file.file])
      toast.success(t('nextcloud.attached.string', { name: file.file.name }))
    }
  }

  // Handle OpenCloud file selection
  const handleOpenCloudFileSelect = async (file: {
    file_path: string
    share_url?: string
    action: string
  }) => {
    dispatch(
      addAttachment({
        draftId,
        attachment: {
          draftId: crypto.randomUUID(),
          name: file.file_path.split('/').pop() || file.file_path,
          size: 0,
          type: 'application/octet-stream',
          share_url: file.share_url,
          cloud_source: 'OpenCloud',
          cloud_action: file.action,
          uploadStatus: 'completed',
        },
      })
    )
    toast.success(t('opencloud.attached.string', { name: file.file_path }))
    setOpenCloudPickerOpen(false)
    setOpenCloudAccessToken(null)
  }

  const handleInsertJitsi = () => {
    const meetId = Math.random().toString(36).substring(2, 10)
    const link = `${jitsiBaseUrl}/${meetId}`
    dispatch(setPendingInsert(`<a href="${link}">${link}</a>`))
  }

  // Schedule send state
  const [schedulePickerOpen, setSchedulePickerOpen] = React.useState(false)

  const handleScheduleConfirm = (isoDateTime: string) => {
    dispatch(setSendAt({ draftId, sendAt: isoDateTime }))
  }

  const handleClearSchedule = () => {
    dispatch(setSendAt({ draftId, sendAt: null }))
  }

  const handleInsertTemplate = (tmplSubject: string, tmplBody: string) => {
    if (tmplSubject) {
      dispatch(updateSubject({ draftId, subject: tmplSubject }))
    }
    if (tmplBody) {
      dispatch(setPendingInsert(tmplBody))
    }
  }

  if (!draft) return null

  const composeDialogs = (
    <>
      {/* Schedule Send picker dialog */}
      <ScheduleSendPicker
        open={schedulePickerOpen}
        onOpenChange={setSchedulePickerOpen}
        onConfirm={handleScheduleConfirm}
        onClear={handleClearSchedule}
        currentValue={sendAt}
      />

      <ComposeSendAlerts
        showNoRecipientAlert={showNoRecipientAlert}
        onNoRecipientAlertOpenChange={setShowNoRecipientAlert}
        emptyContentAlert={emptyContentAlert}
        onEmptyContentAlertOpenChange={(open) =>
          !open && setEmptyContentAlert(null)
        }
        onConfirmSendAnyway={() => void handleConfirmSendAnyway()}
      />

      {/* OpenCloud Picker dialog */}
      <Dialog open={openCloudPickerOpen} onOpenChange={setOpenCloudPickerOpen}>
        <DialogContent
          className="max-h-[80vh] max-w-4xl"
          aria-describedby={undefined}
        >
          <DialogHeader>
            <DialogTitle>{t('opencloud.string')}</DialogTitle>
          </DialogHeader>
          <OpenCloudPicker
            accessToken={openCloudAccessToken || undefined}
            onSelect={handleOpenCloudFileSelect}
          />
        </DialogContent>
      </Dialog>

      {/* Nextcloud Picker dialog */}
      <Dialog open={nextcloudPickerOpen} onOpenChange={setNextcloudPickerOpen}>
        <DialogContent className="z-[110] max-h-[80vh] max-w-4xl">
          <DialogHeader>
            <DialogTitle>{t('nextcloud.string')}</DialogTitle>
          </DialogHeader>
          <OpenCloudPicker
            source="nextcloud"
            accessToken={nextcloudAccessToken || undefined}
            onSelect={handleNextcloudFileSelect}
          />
        </DialogContent>
      </Dialog>
    </>
  )

  const composeBody = (
    <>
      {isDragOver && !showMinimized && (
        <div className="border-primary bg-primary/10 pointer-events-none absolute inset-0 z-50 flex items-center justify-center rounded-lg border-2 border-dashed">
          <div className="text-primary flex flex-col items-center gap-2">
            <Paperclip className="h-8 w-8" />
            <span className="text-sm font-medium">
              {t('drop_files.string')}
            </span>
          </div>
        </div>
      )}

      {!showMinimized && (
        <>
          {/* ── Body ───────────────────────────────────────────────────── */}
          <div className="flex-1 overflow-hidden">
            <div className="flex h-full flex-col">
              <ComposeHeader draftId={draftId} />
              <div
                className={cn(
                  'mt-4 flex flex-1 flex-col overflow-y-auto',
                  styles.compose_editor
                )}
              >
                <CustomEditor draftId={draftId} />
              </div>
            </div>
          </div>

          {/* ── Attachment list ─────────────────────────────────────────── */}
          <ComposeAttachmentList
            draftId={draftId}
            accountId={accountId}
            mailKey={mailKey}
            attachments={attachments}
          />

          {/* ── Toolbar ─────────────────────────────────────────────────── */}
          <ComposeToolbar
            draftId={draftId}
            fileInputRef={fileInputRef}
            isUploading={isUploading}
            onAttachmentClick={handleAttachmentClick}
            onFileChange={handleFileChange}
            jitsiEnabled={Boolean(jitsiLinkEnabled && jitsiBaseUrl)}
            onInsertJitsi={handleInsertJitsi}
            requestReadReceipt={requestReadReceipt}
            signMessage={signMessage}
            encryptMessage={encryptMessage}
            selectedPriority={selectedPriority}
            isSending={isSending}
            onSend={() => void handleSend()}
            sendAt={sendAt}
            onScheduleSend={() => setSchedulePickerOpen(true)}
            onClearSchedule={handleClearSchedule}
            subject={subject}
            body={body}
            onInsertTemplate={handleInsertTemplate}
            onOpenCloudAttachment={handleOpenCloudAttachment}
            onNextcloudAttachment={handleNextcloudAttachment}
          />
        </>
      )}
    </>
  )

  if (fullPage) {
    // SOGo5 compose = the mail module split: form fields in the left column,
    // editor in the #EEEEEE reading pane. Same geometry as the classic mail list.
    return (
      <div className="classic-compose flex h-full w-full flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-row">
          <div className="border-border flex w-[38%] min-w-0 shrink-0 flex-col overflow-hidden border-r">
            <ComposeHeader draftId={draftId} />
            <div className="border-border border-t" />
            <ComposeAttachmentList
              draftId={draftId}
              accountId={accountId}
              mailKey={mailKey}
              attachments={attachments}
            />
            <div className="flex-1" />
            <ComposeToolbar
              draftId={draftId}
              fileInputRef={fileInputRef}
              isUploading={isUploading}
              onAttachmentClick={handleAttachmentClick}
              onFileChange={handleFileChange}
              jitsiEnabled={Boolean(jitsiLinkEnabled && jitsiBaseUrl)}
              onInsertJitsi={handleInsertJitsi}
              requestReadReceipt={requestReadReceipt}
              signMessage={signMessage}
              encryptMessage={encryptMessage}
              selectedPriority={selectedPriority}
              isSending={isSending}
              onSend={() => void handleSend()}
              sendAt={sendAt}
              onScheduleSend={() => setSchedulePickerOpen(true)}
              onClearSchedule={handleClearSchedule}
              subject={subject}
              body={body}
              onInsertTemplate={handleInsertTemplate}
              onOpenCloudAttachment={handleOpenCloudAttachment}
              onNextcloudAttachment={handleNextcloudAttachment}
            />
          </div>
          <div className="classic-reading-pane flex min-w-0 flex-1 flex-col overflow-hidden">
            <div
              className={cn(
                'flex flex-1 flex-col overflow-y-auto',
                styles.compose_editor
              )}
            >
              <CustomEditor draftId={draftId} />
            </div>
          </div>
        </div>
        {composeDialogs}
      </div>
    )
  }

  return (
    <motion.div
      style={{ x }}
      drag={isDraggable ? 'x' : false}
      dragControls={dragControls}
      dragListener={false}
      dragMomentum={false}
      dragElastic={0}
      onFocusCapture={() => dispatch(setActiveDraft(draftId))}
      onPointerDownCapture={() => dispatch(setActiveDraft(draftId))}
      className={cn(
        'bg-background pointer-events-auto relative flex flex-col border transition-all duration-300',
        !isMobile && !isMaximized && 'rounded-t-lg',
        containerClasses,
        isMaximized && !isMobile && 'rounded-lg'
      )}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={(e) => void handleDrop(e)}
    >
      {composeBody}

      <ComposeWindowHeader
        subject={subject}
        isMobile={isMobile}
        isDraggable={isDraggable}
        showMinimized={showMinimized}
        isMaximized={isMaximized}
        isSending={isSending}
        isUploading={isUploading}
        dragControls={dragControls}
        onMinimize={handleMinimize}
        onMaximize={handleMaximize}
        onRestore={handleRestore}
        onDiscardDraft={() => void handleDiscardDraft()}
        onClose={handleClose}
      />

      {composeDialogs}
    </motion.div>
  )
}

export default FloatingCompose
