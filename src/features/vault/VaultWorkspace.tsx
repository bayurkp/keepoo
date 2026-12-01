import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  collectSearchableEntries,
  exportVaultCsv,
  filterEntries,
  getEntryFieldText,
  openableUrl,
  saveDatabase,
} from '@/core/kdbx'
import { type KdbxEntry, type KdbxGroup } from 'kdbxweb'
import {
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Lock,
  Plus,
  Search as SearchIcon,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useVaultStore } from '@/stores/vault-store'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { DriveSyncActions } from '@/features/sync/DriveSyncActions'
import { AutoLockWatcher } from './components/AutoLockWatcher'
import { EntryDetailSheet } from './components/EntryDetailSheet'
import { GroupTree } from './components/GroupTree'
import { applyEntryDraft } from './components/entry-draft'

function triggerBlobDownload(filename: string, data: BlobPart, type: string) {
  const blob = new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function VaultWorkspace() {
  const navigate = useNavigate()
  const {
    db,
    fileName,
    isDirty,
    revision,
    selectedGroupUuid,
    searchQuery,
    selectGroup,
    setSearchQuery,
    markDirty,
    markSaved,
    copySecretWithAutoClear,
    lockVault,
  } = useVaultStore()

  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<KdbxEntry | null>(null)
  const [isNewEntry, setIsNewEntry] = useState(false)
  const [csvConfirmOpen, setCsvConfirmOpen] = useState(false)

  const activeGroup = useMemo(() => {
    if (!db) return undefined
    return (
      (selectedGroupUuid ? db.getGroup(selectedGroupUuid) : undefined) ??
      db.getDefaultGroup()
    )
    // revision triggers recompute on tree mutations
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, selectedGroupUuid, revision])

  const displayedEntries = useMemo(() => {
    if (!db) return []
    if (searchQuery.trim()) {
      return filterEntries(collectSearchableEntries(db), searchQuery)
    }
    if (!activeGroup) return []
    return activeGroup.entries.map((entry) => ({ entry, group: activeGroup }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, activeGroup, searchQuery, revision])

  if (!db) {
    return (
      <div className='mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center'>
        <KeyRound className='size-10 text-muted-foreground' />
        <div className='flex flex-col gap-1'>
          <h1 className='text-xl font-semibold'>Vault Locked</h1>
          <p className='text-sm text-muted-foreground'>
            Unlock a local or Google Drive `.kdbx` database to view your
            entries.
          </p>
        </div>
        <Button onClick={() => void navigate({ to: '/' })}>
          Go to Unlock Screen
        </Button>
      </div>
    )
  }

  async function handleDownloadKdbx() {
    if (!db) return
    const bytes = await saveDatabase(db)
    triggerBlobDownload(
      fileName || 'vault.kdbx',
      bytes,
      'application/octet-stream'
    )
    markSaved({ fileSize: bytes.byteLength })
    toast.success(`Downloaded ${fileName || 'vault.kdbx'}`)
  }

  function handleExportCsv() {
    if (!db) return
    const csv = exportVaultCsv(db)
    const base = (fileName || 'vault').replace(/\.kdbx$/i, '')
    triggerBlobDownload(`${base}.csv`, csv, 'text/csv;charset=utf-8')
    setCsvConfirmOpen(false)
    toast.warning('Exported plaintext CSV. Store or delete it securely.')
  }

  async function handleCopy(secret: string, label: string) {
    if (!secret) return
    try {
      await copySecretWithAutoClear(secret)
      toast.success(`${label} copied (auto-clears shortly)`)
    } catch {
      toast.error('Clipboard access denied by browser.')
    }
  }

  function handleCreateGroup(parent: KdbxGroup) {
    if (!db) return
    const name = window.prompt('New group name', 'New Group')?.trim()
    if (!name) return
    const created = db.createGroup(parent, name)
    markDirty()
    selectGroup(created.uuid.id)
  }

  function handleLock() {
    lockVault()
    void navigate({ to: '/' })
  }

  return (
    <div className='flex flex-col gap-4'>
      <AutoLockWatcher />

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap items-center gap-2'>
          <h1 className='text-2xl font-bold tracking-tight'>
            {db.meta.name || fileName || 'Vault'}
          </h1>
          <Badge variant={isDirty ? 'default' : 'secondary'}>
            {isDirty ? 'Unsaved edits' : 'Synced / Saved'}
          </Badge>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          <DriveSyncActions />
          <Button
            type='button'
            size='sm'
            onClick={() => {
              setEditingEntry(null)
              setIsNewEntry(true)
              setSheetOpen(true)
            }}
          >
            <Plus data-icon='inline-start' />
            New Entry
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => void handleDownloadKdbx()}
          >
            <Download data-icon='inline-start' />
            Download .kdbx
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => setCsvConfirmOpen(true)}
          >
            <FileSpreadsheet data-icon='inline-start' />
            Export CSV
          </Button>
          <Button
            type='button'
            variant='secondary'
            size='sm'
            onClick={handleLock}
          >
            <Lock data-icon='inline-start' />
            Lock Vault
          </Button>
        </div>
      </div>

      <div className='grid gap-4 md:grid-cols-[240px_1fr]'>
        <aside className='rounded-lg border bg-card p-3 text-card-foreground'>
          <GroupTree
            db={db}
            selectedGroupUuid={activeGroup?.uuid.id ?? null}
            onSelectGroup={(uuid) => {
              setSearchQuery('')
              selectGroup(uuid)
            }}
            onCreateGroup={handleCreateGroup}
          />
        </aside>

        <section className='flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground'>
          <div className='relative'>
            <SearchIcon className='absolute inset-s-3 top-2.5 size-4 text-muted-foreground' />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Search entries by title, username, URL, or tag...'
              className='ps-9'
            />
          </div>

          <div className='overflow-x-auto rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead className='hidden sm:table-cell'>URL</TableHead>
                  <TableHead className='text-end'>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedEntries.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className='py-8 text-center text-sm text-muted-foreground'
                    >
                      No entries in this view.
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedEntries.map(({ entry }) => {
                    const title =
                      getEntryFieldText(entry, 'Title') || '(no title)'
                    const username = getEntryFieldText(entry, 'UserName')
                    const password = getEntryFieldText(entry, 'Password')
                    const rawUrl = getEntryFieldText(entry, 'URL')
                    const safeHref = openableUrl(rawUrl)

                    return (
                      <TableRow
                        key={entry.uuid.id}
                        className='cursor-pointer'
                        onClick={() => {
                          setEditingEntry(entry)
                          setIsNewEntry(false)
                          setSheetOpen(true)
                        }}
                      >
                        <TableCell className='font-medium'>{title}</TableCell>
                        <TableCell className='text-muted-foreground'>
                          {username || '—'}
                        </TableCell>
                        <TableCell className='hidden max-w-48 truncate sm:table-cell'>
                          {safeHref ? (
                            <a
                              href={safeHref}
                              target='_blank'
                              rel='noopener noreferrer'
                              onClick={(e) => e.stopPropagation()}
                              className='inline-flex items-center gap-1 text-xs text-primary underline'
                            >
                              <span className='truncate'>{rawUrl}</span>
                              <ExternalLink className='size-3 shrink-0' />
                            </a>
                          ) : (
                            <span className='text-muted-foreground'>—</span>
                          )}
                        </TableCell>
                        <TableCell
                          className='text-end'
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className='inline-flex items-center gap-1'>
                            <Button
                              type='button'
                              variant='ghost'
                              size='icon'
                              aria-label={`Copy username for ${title}`}
                              disabled={!username}
                              onClick={() =>
                                void handleCopy(username, 'Username')
                              }
                            >
                              <Copy />
                            </Button>
                            <Button
                              type='button'
                              variant='ghost'
                              size='sm'
                              aria-label={`Copy password for ${title}`}
                              disabled={!password}
                              onClick={() =>
                                void handleCopy(password, 'Password')
                              }
                            >
                              PW
                            </Button>
                            <Button
                              type='button'
                              variant='ghost'
                              size='icon'
                              aria-label={`Delete ${title}`}
                              onClick={() => {
                                db.remove(entry)
                                markDirty()
                                toast.success(`Removed ${title}`)
                              }}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>

      <EntryDetailSheet
        open={sheetOpen}
        db={db}
        entry={editingEntry}
        isNew={isNewEntry}
        onOpenChange={setSheetOpen}
        onSave={(draft) => {
          const targetGroup = activeGroup ?? db.getDefaultGroup()
          const target =
            isNewEntry || !editingEntry
              ? db.createEntry(targetGroup)
              : editingEntry
          applyEntryDraft(target, draft, isNewEntry)
          markDirty()
          setSheetOpen(false)
          toast.success(isNewEntry ? 'Entry created' : 'Entry updated')
        }}
        onCopy={(secret, label) => void handleCopy(secret, label)}
        onRestoreHistory={(entry, index) => {
          const snapshot = entry.history[index]
          if (!snapshot) return
          entry.pushHistory()
          entry.copyFrom(snapshot)
          entry.times.update()
          markDirty()
          setSheetOpen(false)
          toast.success('Restored entry snapshot from history')
        }}
        onAttachFile={async (entry, file) => {
          const buf = await file.arrayBuffer()
          const bin = await db.createBinary(buf)
          entry.binaries.set(file.name, bin)
          entry.times.update()
          markDirty()
          toast.success(`Attached ${file.name}`)
        }}
        onRemoveAttachment={(entry, name) => {
          entry.binaries.delete(name)
          entry.times.update()
          markDirty()
        }}
      />

      <AlertDialog open={csvConfirmOpen} onOpenChange={setCsvConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Export unencrypted CSV?</AlertDialogTitle>
            <AlertDialogDescription>
              Exporting to CSV writes every password and secret as plaintext on
              disk. Only proceed if you will encrypt or delete the file
              immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleExportCsv}>
              Export Plaintext CSV
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
