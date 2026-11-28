'use client'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useBrowseNextcloudFilesQuery,
  useExchangeNextcloudTokenMutation,
  type NextcloudFile,
} from '@/features/mails/store/nextcloud-api'
import {
  useBrowseOpenCloudFilesQuery,
  useExchangeOpenCloudTokenMutation,
  useSelectOpenCloudFileMutation,
} from '@/features/mails/store/opencloud-api'
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  ImageIcon,
  Loader2,
  File as LucideFile,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { ReactNode, useCallback, useState } from 'react'
import { toast } from 'sonner'

function FileIcon({ type }: { type: string }) {
  switch (type) {
    case 'folder':
      return <Folder className="h-4 w-4 text-yellow-600" aria-hidden="true" />
    case 'pdf':
      return <FileText className="h-4 w-4 text-red-600" aria-hidden="true" />
    case 'image':
      return <ImageIcon className="h-4 w-4 text-blue-600" aria-hidden="true" />
    default:
      return (
        <LucideFile
          className="text-muted-foreground h-4 w-4"
          aria-hidden="true"
        />
      )
  }
}

function guessType(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'pdf') return 'pdf'
  if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp'].includes(ext)) return 'image'
  return 'file'
}

interface FileItem {
  name: string
  type: 'folder' | 'file'
  size: number
  modified: string | number
}

interface OpenCloudPickerProps {
  onSelect: (file: {
    file_path: string
    share_url?: string
    action: string
    file?: File
  }) => void
  accessToken?: string
  source?: 'opencloud' | 'nextcloud'
}

export function OpenCloudPicker({
  onSelect,
  accessToken: externalToken,
  source = 'opencloud',
}: OpenCloudPickerProps): ReactNode {
  const t = useTranslations('OPENCLOUD')
  const [currentPath, setCurrentPath] = useState('/')
  const [search, setSearch] = useState('')
  const isNextcloud = source === 'nextcloud'

  const [exchangeNcToken, ncTokenResult] = useExchangeNextcloudTokenMutation()
  const [exchangeOcToken, ocTokenResult] = useExchangeOpenCloudTokenMutation()
  const exchangeToken = isNextcloud ? exchangeNcToken : exchangeOcToken
  // the token mutation answers either the bare token object or the {data: …} envelope
  const tokenData = (isNextcloud ? ncTokenResult : ocTokenResult).data as
    | { access_token?: string; data?: { access_token?: string } }
    | undefined
  const exchangedToken =
    tokenData?.data?.access_token ?? tokenData?.access_token ?? ''
  const ncBrowse = useBrowseNextcloudFilesQuery(
    {
      token: externalToken ? externalToken : exchangedToken,
      path: currentPath,
    },
    { skip: !isNextcloud || (!externalToken && !exchangedToken) }
  )
  const ocBrowse = useBrowseOpenCloudFilesQuery(
    {
      token: externalToken ? externalToken : exchangedToken,
      path: currentPath,
    },
    { skip: isNextcloud || (!externalToken && !exchangedToken) }
  )
  // the browse queries answer either the bare listing or the {data: …} envelope
  type BrowseResult = {
    data?: { files?: NextcloudFile[] }
    files?: NextcloudFile[]
  }
  const { data: browseData, isLoading: browseLoading } = (
    isNextcloud ? ncBrowse : ocBrowse
  ) as {
    data: BrowseResult | undefined
    isLoading: boolean
  }
  const [selectFile, { isLoading: selecting }] =
    useSelectOpenCloudFileMutation()

  const files: FileItem[] = browseData?.data?.files ?? browseData?.files ?? []

  const handleRefresh = useCallback(() => {
    if (!externalToken) {
      exchangeToken({ scopes: ['files.read', 'files.write'] })
    }
  }, [exchangeToken, externalToken])

  const handleNavigate = useCallback(
    (folder: string) => {
      const newPath =
        currentPath === '/' ? `/${folder}` : `${currentPath}/${folder}`
      setCurrentPath(newPath)
    },
    [currentPath]
  )

  const handleBack = useCallback(() => {
    const parts = currentPath.split('/').filter(Boolean)
    parts.pop()
    setCurrentPath(parts.length === 0 ? '/' : `/${parts.join('/')}`)
  }, [currentPath])

  const handlePick = useCallback(
    async (file: FileItem) => {
      if (file.type === 'folder') {
        handleNavigate(file.name)
        return
      }
      const token = externalToken ? externalToken : exchangedToken
      const filePath =
        currentPath === '/' ? `/${file.name}` : `${currentPath}/${file.name}`
      try {
        if (isNextcloud) {
          // Download the raw bytes from Nextcloud and attach them like a local file.
          // sogo6-server re-exchanges a fresh Nextcloud token internally; this
          // call needs the SOGo session JWT (same one the apiClient uses).
          const sogoJwt =
            localStorage.getItem('NEXT_PUBLIC_JWT_STORAGE_KEY') || ''
          const resp = await fetch(
            `/api/user/v1/nextcloud/files/content?path=${encodeURIComponent(filePath)}`,
            { headers: { Authorization: `Bearer ${sogoJwt}` } }
          )
          if (!resp.ok) throw new Error(`content ${resp.status}`)
          const blob = await resp.blob()
          const f = new File([blob], file.name, {
            type: blob.type || 'application/octet-stream',
          })
          onSelect({ file_path: filePath, action: 'attach', file: f })
        } else {
          const result = await selectFile({
            token,
            file_path: filePath,
            action: 'attach',
          }).unwrap()
          onSelect({
            file_path: result.file_path,
            share_url: result.share_url,
            action: result.action,
          })
        }
        toast.success(t('picker.attached.string', { name: file.name }))
      } catch {
        toast.error(t('picker.error.string'))
      }
    },
    [
      externalToken,
      tokenData,
      currentPath,
      selectFile,
      onSelect,
      t,
      handleNavigate,
      isNextcloud,
    ]
  )

  const filteredFiles = search
    ? files.filter((f: FileItem) =>
        f.name.toLowerCase().includes(search.toLowerCase())
      )
    : files

  const folders = filteredFiles.filter((f: FileItem) => f.type === 'folder')
  const nonFolders = filteredFiles.filter((f: FileItem) => f.type !== 'folder')

  return (
    <div className="flex h-full w-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 border-b p-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          disabled={currentPath === '/'}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="text-muted-foreground flex-1 truncate font-mono text-sm">
          {currentPath}
        </div>
        <Button variant="ghost" size="sm" onClick={handleRefresh}>
          <Loader2
            className={`h-4 w-4 ${browseLoading ? 'animate-spin' : ''}`}
          />
        </Button>
      </div>

      {/* Search */}
      <div className="border-b p-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('picker.search.string')}
          className="h-8 text-xs"
        />
      </div>

      {/* Files */}
      <ScrollArea className="flex-1">
        <div className="p-1">
          {browseLoading ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="text-muted-foreground py-8 text-center text-xs">
              {t('picker.empty.string')}
            </div>
          ) : (
            <>
              {folders.map((file: FileItem) => (
                <button
                  key={file.name}
                  onClick={() => handleNavigate(file.name)}
                  className="hover:bg-muted flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm"
                >
                  <FileIcon type="folder" />
                  <span className="flex-1 truncate">{file.name}</span>
                  <ChevronRight className="text-muted-foreground h-3 w-3" />
                </button>
              ))}
              {nonFolders.map((file: FileItem) => (
                <button
                  key={file.name}
                  onClick={() => handlePick(file)}
                  disabled={selecting}
                  className="hover:bg-muted flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm"
                >
                  <FileIcon type={guessType(file.name)} />
                  <span className="flex-1 truncate">{file.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {(file.size / 1024).toFixed(0)}
                    {t('picker.kb.string')}
                  </span>
                </button>
              ))}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

export default OpenCloudPicker
