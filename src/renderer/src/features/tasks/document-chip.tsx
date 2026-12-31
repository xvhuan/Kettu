import { useEffect, useRef, type RefObject } from 'react'
import {
  Copy01Icon,
  File01Icon,
  FolderOpenIcon,
  MoreHorizontalIcon,
} from '@hugeicons/core-free-icons'
import { useTranslation } from 'react-i18next'
import { projectFileProblem } from '@shared/artifact-project-file'
import type { ArtifactSummary } from '@shared/artifacts'
import type { RoundView } from '@shared/workflow'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@renderer/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@renderer/components/ui/dropdown-menu'
import { copyArtifactReference } from '@renderer/features/artifacts/menu-entries'
import { useExportItems, useSaveToProject } from '@renderer/features/artifacts/use-export-items'
import {
  copyPaths,
  hostFilePath,
  isLocalProject,
  showFileInManager,
} from '@renderer/features/files/operations'
import { Glyph } from '@renderer/features/shell/glyph'
import { artifactHost } from '@renderer/lib/host'
import { hostOfPath } from '@renderer/lib/host-paths'
import { fileManagerName } from '@renderer/lib/platform'
import { cn } from '@renderer/lib/utils'
import { useViewerState } from '@renderer/stores/artifact-viewer'
import { artifactListShown, useArtifactsStore } from '@renderer/stores/artifacts'
import { cachedHostScopeOf, HostScopeContext, LOCAL_SCOPE } from '@renderer/stores/host-scope'
import { useResolvedHostLabel } from '@renderer/stores/hosts'
import { artifactShown, openArtifactTab, useViewStore } from '@renderer/stores/view'

const tool =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-md text-(--thread-muted) hover:bg-(--shell-chip-hover) hover:text-(--thread-ink) focus-visible:outline-[1.5px] focus-visible:outline-(--focus) pointer-coarse:size-9'

const shortcut =
  'min-h-6 rounded-md text-hint font-medium text-(--control-on) hover:underline focus-visible:outline-[1.5px] focus-visible:outline-(--focus) pointer-coarse:min-h-9'

export function DocumentChip({
  panel,
  document: { artifactId, title, version },
  variant = 'timeline',
  onOpenArtifact,
}: {
  panel: string
  document: NonNullable<RoundView['document']>
  variant?: 'timeline' | 'row' | 'review' | 'excerpt' | 'inspector'
  onOpenArtifact?: (id: string) => void
}) {
  const { t } = useTranslation(['tasks', 'artifacts', 'files'])
  const trigger = useRef<HTMLButtonElement>(null)
  const open = useViewStore((state) => artifactShown(state, panel, artifactId))
  const summary = useArtifactsStore((state) => state.list?.find((item) => item.id === artifactId))
  const preview = useViewerState(artifactId, (state) => state.version) ?? summary?.version
  const hidden = useArtifactsStore((state) => state.hidden.has(artifactId))
  useEffect(() => {
    if (variant === 'row') return
    artifactListShown(true)
    return () => artifactListShown(false)
  }, [variant])
  const hostId = hostOfPath(summary?.project ?? '') ?? artifactHost(artifactId)
  const host = useResolvedHostLabel(hostId, t('deliverables.remote'))
  const scope = hostId ? cachedHostScopeOf(hostId) : LOCAL_SCOPE
  if (hidden) return null
  const current = summary?.version === version
  const unsynced = current && !summary.projectFile
  const file =
    current && !summary.scratch && summary.projectFile && !projectFileProblem(summary.projectFile)
      ? summary.projectFile
      : null
  const row = variant === 'row'
  const stacked = variant === 'review' || variant === 'inspector'
  const different = preview !== undefined && preview !== version
  const caption = different
    ? t('deliverables.versions', { version, preview })
    : t(
        onOpenArtifact ? 'review.versionOnly' : stacked ? 'review.version' : 'deliverables.version',
        { version },
      )
  const more = t('artifacts:card.more', { title })
  const copy = t('files:tree.copyPath')
  const reveal = t('files:preview.showIn', { name: fileManagerName() })
  const actions = (Item: typeof DropdownMenuItem | typeof ContextMenuItem) =>
    summary && (
      <>
        <Item onClick={() => copyArtifactReference(summary)}>
          <Glyph icon={Copy01Icon} size={15} />
          <span className="flex min-w-0 flex-col">
            {t('artifacts:menu.copyReference')}
            <span className="text-hint text-tertiary">{t('deliverables.reference')}</span>
          </span>
        </Item>
        {unsynced && scope && (
          <HostScopeContext value={scope}>
            <SaveItems summary={summary} Item={Item} />
          </HostScopeContext>
        )}
      </>
    )
  return (
    <ContextMenu disabled={!summary}>
      <ContextMenuTrigger
        className={cn(
          'flex min-w-0 max-w-full flex-col text-hint text-(--thread-ink)',
          !row && variant !== 'excerpt' && 'rounded-lg bg-(--thread-chip) px-2 py-1',
          variant === 'timeline' && 'w-fit',
          stacked && 'w-full py-2',
        )}
      >
        <div className="flex min-w-0 items-center gap-1">
          <button
            type="button"
            ref={trigger}
            title={t('timeline.document', { title, version })}
            aria-pressed={onOpenArtifact ? undefined : open}
            onClick={() => {
              if (useArtifactsStore.getState().hidden.has(artifactId)) return
              if (onOpenArtifact) onOpenArtifact(artifactId)
              else openArtifactTab(panel, artifactId, { preview: true })
            }}
            className={cn(
              'flex min-h-6 min-w-0 items-center gap-1.5 rounded-md text-left focus-visible:outline-[1.5px] focus-visible:outline-(--focus) aria-pressed:shadow-[inset_0_0_0_1px_var(--focus)]',
              row ? 'text-small' : 'hover:bg-(--shell-chip-hover)',
              stacked && 'flex-1',
            )}
          >
            <Glyph
              icon={File01Icon}
              size={row ? 14 : 13}
              className={cn('shrink-0', row && 'mt-1 self-start')}
            />
            <span
              className={cn(
                'min-w-0',
                row ? 'wrap-anywhere whitespace-normal' : 'flex gap-x-1.5',
                !row && (stacked || different || onOpenArtifact ? 'flex-col' : 'items-center'),
              )}
            >
              <span
                className={cn(
                  row ? 'thread-link' : 'truncate',
                  variant === 'review' && 'text-small font-medium',
                  variant === 'inspector' && 'text-meta font-medium text-primary',
                )}
              >
                {title}
              </span>
              {row && ' '}
              <span
                className={cn(
                  'shrink-0 text-hint text-(--thread-muted) tabular-nums',
                  row && 'inline-block',
                )}
              >
                {caption}
              </span>
            </span>
            {onOpenArtifact && (
              <span className="ml-auto shrink-0 font-medium text-(--control-on)">
                {t('review.viewFull')}
              </span>
            )}
          </button>
          {summary && (
            <DropdownMenu>
              <DropdownMenuTrigger className={tool} aria-label={more} title={more}>
                <Glyph icon={MoreHorizontalIcon} size={16} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">{actions(DropdownMenuItem)}</DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {unsynced && (
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 pl-5">
            <button
              type="button"
              className={shortcut}
              onClick={() => copyArtifactReference(summary)}
            >
              {t('artifacts:menu.copyReference')}
            </button>
            {scope && (
              <HostScopeContext value={scope}>
                <SaveShortcut summary={summary} titleButton={trigger} />
              </HostScopeContext>
            )}
          </div>
        )}
        {(file || hostId) && (
          <div className="flex min-w-0 items-center gap-1 pl-5 text-(--thread-muted)">
            {hostId && (
              <span className="max-w-1/2 shrink-0 truncate font-medium" title={host}>
                {host}
              </span>
            )}
            {summary && file && (
              <>
                <span className="truncate" title={file} data-selectable="">
                  {file}
                </span>
                <button
                  type="button"
                  className={tool}
                  aria-label={copy}
                  title={copy}
                  onClick={() => copyPaths(summary.project, [file], false)}
                >
                  <Glyph icon={Copy01Icon} size={14} />
                </button>
                {!hostId && isLocalProject(summary.project) && (
                  <button
                    type="button"
                    className={tool}
                    aria-label={reveal}
                    title={reveal}
                    onClick={() =>
                      showFileInManager(hostFilePath(summary.project, file), {
                        projectPath: summary.project,
                        relativePath: file,
                      })
                    }
                  >
                    <Glyph icon={FolderOpenIcon} size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </ContextMenuTrigger>
      <ContextMenuContent finalFocus={trigger}>{actions(ContextMenuItem)}</ContextMenuContent>
    </ContextMenu>
  )
}

function exportTarget(summary: ArtifactSummary) {
  return {
    ...summary,
    latest: false,
    project: summary.scratch ? null : summary.project,
    projectFile: null,
    saveCopyOnly: true,
  }
}

function SaveShortcut({
  summary,
  titleButton,
}: {
  summary: ArtifactSummary
  titleButton: RefObject<HTMLButtonElement | null>
}) {
  const { t } = useTranslation('artifacts')
  const button = useRef<HTMLButtonElement>(null)
  const save = useSaveToProject(exportTarget(summary), () => button.current ?? titleButton.current)
  return (
    save && (
      <button type="button" ref={button} className={shortcut} onClick={save}>
        {t('saveToProject.menu')}
      </button>
    )
  )
}

function SaveItems({
  summary,
  Item,
}: {
  summary: ArtifactSummary
  Item: typeof DropdownMenuItem | typeof ContextMenuItem
}) {
  const items = useExportItems(exportTarget(summary))
  return items.map((item) => (
    <Item key={item.label} disabled={item.disabled} onClick={item.onSelect}>
      {item.icon && <Glyph icon={item.icon} size={15} />}
      {item.logo}
      {item.label}
    </Item>
  ))
}
