import { isGroupInRecycleBin } from '@/core/kdbx'
import { type Kdbx, type KdbxGroup } from 'kdbxweb'
import { Folder, FolderPlus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface GroupTreeProps {
  db: Kdbx
  selectedGroupUuid: string | null
  onSelectGroup: (uuid: string) => void
  onCreateGroup: (parent: KdbxGroup) => void
}

function GroupNode({
  db,
  group,
  depth,
  selectedGroupUuid,
  onSelectGroup,
}: {
  db: Kdbx
  group: KdbxGroup
  depth: number
  selectedGroupUuid: string | null
  onSelectGroup: (uuid: string) => void
}) {
  const isSelected = group.uuid.id === selectedGroupUuid
  const isBin = isGroupInRecycleBin(db, group)

  return (
    <div className='flex flex-col gap-0.5'>
      <button
        type='button'
        onClick={() => onSelectGroup(group.uuid.id)}
        style={{ paddingInlineStart: `${depth * 12 + 10}px` }}
        className={cn(
          'flex items-center justify-between gap-2 rounded-md py-1.5 pe-2.5 text-start text-sm transition-colors',
          isSelected
            ? 'bg-accent font-medium text-accent-foreground'
            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
        )}
      >
        <span className='flex min-w-0 items-center gap-2'>
          {isBin ? (
            <Trash2 className='size-4 shrink-0' />
          ) : (
            <Folder className='size-4 shrink-0' />
          )}
          <span className='truncate'>{group.name ?? 'Group'}</span>
        </span>
        <Badge variant='secondary' className='tabular-nums'>
          {group.entries.length}
        </Badge>
      </button>

      {group.groups.map((child) => (
        <GroupNode
          key={child.uuid.id}
          db={db}
          group={child}
          depth={depth + 1}
          selectedGroupUuid={selectedGroupUuid}
          onSelectGroup={onSelectGroup}
        />
      ))}
    </div>
  )
}

export function GroupTree({
  db,
  selectedGroupUuid,
  onSelectGroup,
  onCreateGroup,
}: GroupTreeProps) {
  const defaultGroup = db.getDefaultGroup()
  const activeGroup =
    (selectedGroupUuid ? db.getGroup(selectedGroupUuid) : undefined) ??
    defaultGroup

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex items-center justify-between'>
        <span className='text-xs font-semibold tracking-wider text-muted-foreground uppercase'>
          Groups
        </span>
        {activeGroup && (
          <Button
            type='button'
            variant='ghost'
            size='icon'
            aria-label='New subgroup'
            onClick={() => onCreateGroup(activeGroup)}
          >
            <FolderPlus />
          </Button>
        )}
      </div>

      <div className='flex flex-col gap-0.5'>
        {db.groups.map((root) => (
          <GroupNode
            key={root.uuid.id}
            db={db}
            group={root}
            depth={0}
            selectedGroupUuid={selectedGroupUuid}
            onSelectGroup={onSelectGroup}
          />
        ))}
      </div>
    </div>
  )
}
