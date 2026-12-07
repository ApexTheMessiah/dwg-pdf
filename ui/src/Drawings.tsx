import { HugeiconsIcon } from '@hugeicons/react'
import { Delete02Icon, File01Icon, FileAttachmentIcon, FolderOpenIcon, MoreHorizontalIcon, Search01Icon, Alert02Icon } from '@hugeicons/core-free-icons'
import { useMemo, useState } from 'react'

import { GlassBadge, GlassSlideToConfirm } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuSeparator, GlassMenuTrigger } from '@/components/liquid-glass/glass-menu'
import { GlassSearch } from '@/components/liquid-glass/glass-search'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'

import { api, fileName, folderOf, warn, type Output, type State } from './api'
import { useT } from './i18n'

const BADGE: Record<State, string> = {
  Done: 'bg-white text-neutral-900',
  Failed: 'bg-rose-500 text-white',
  Busy: 'bg-neutral-500 text-white',
}
type Sort = 'picked' | 'name' | 'folder'

type Props = {
  files: string[]
  setFiles: (f: string[]) => void
  off: Set<string>
  setOff: (s: Set<string>) => void
  states: Map<string, { state: State }>
  log: string[]
  busy: boolean
  onFind: (text: string) => void
}

/** The left panel: the picked drawings, which of them run, how each went, and what to do with one. */
export function Drawings({ files, setFiles, off, setOff, states, log, busy, onFind }: Props) {
  const t = useT()
  const [sort, setSort] = useState<Sort>('picked')
  const [flash, setFlash] = useState<string | null>(null)
  const shown = useMemo(() => {
    const key = sort === 'name' ? fileName : sort === 'folder' ? (f: string) => folderOf(f) + '\\' + fileName(f) : null
    return key ? [...files].sort((a, b) => key(a).localeCompare(key(b), 'tr')) : files
  }, [files, sort])

  const open = async (f: string, kind: Output) => {
    if (!(await (await api).open_output(f, kind))) toast.info(t.notMade, { description: t.runFirst(fileName(f)) })
  }
  const show = (f: string) => {
    setFlash(f)
    document.getElementById(f)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setTimeout(() => setFlash(null), 1600)
  }

  return (
    <aside className="flex min-h-0 flex-col rounded-3xl border border-white/10 bg-[#121317]/55">
      <div className="flex h-16 items-center justify-between gap-2 px-5">
        <span className="text-sm font-semibold">{t.drawings} <span className="font-normal text-white/50">{files.length - off.size}/{files.length}</span></span>
        <GlassSelect label={<span className="sr-only">{t.sortList}</span>} className="!w-40" value={sort} onValueChange={(v) => setSort((v ?? 'picked') as Sort)}
          options={[{ value: 'picked', label: t.asPicked }, { value: 'name', label: t.byName }, { value: 'folder', label: t.byFolder }]} />
      </div>

      <div className="px-4 pb-3">
        <GlassSearch label={t.findDrawing} placeholder={t.findDrawing} className="w-full" empty={t.nothingFound}
          onAction={(item, layer) => (layer.value === 'drawings' ? show(item.value) : onFind(item.value))}
          layers={[
            { value: 'drawings', label: t.drawings, icon: <HugeiconsIcon icon={File01Icon} />,
              items: files.map((f) => ({ value: f, label: fileName(f), description: folderOf(f) })) },
            { value: 'warnings', label: t.warnings, icon: <HugeiconsIcon icon={Alert02Icon} />,
              items: [...new Set(log.filter(warn))].map((l) => ({ value: l, label: l })) },
          ]} />
      </div>

      <ul className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto border-t border-white/10 p-2">
        {files.length === 0 && (
          <li className="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm leading-relaxed text-white/50">
            <HugeiconsIcon icon={Search01Icon} className="opacity-60" />
            {t.emptyList[0]}<br />{t.emptyList[1]}
          </li>
        )}
        {shown.map((f) => {
          const st = states.get(fileName(f))?.state
          return (
            <li key={f} id={f} title={f}
              className={`flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors duration-500 ${flash === f ? 'bg-white/15' : 'hover:bg-white/[0.05]'}`}>
              <Checkbox label="" size="sm" color="#8e8e93" checked={!off.has(f)} disabled={busy}
                onChange={(on) => { const s = new Set(off); if (on) s.delete(f); else s.add(f); setOff(s) }} />
              <div className={`min-w-0 flex-1 ${off.has(f) ? 'opacity-45' : ''}`}>
                <div className="truncate text-sm">{fileName(f)}</div>
                <div className="truncate text-xs text-white/45">{folderOf(f)}</div>
              </div>
              {st && <GlassBadge className={BADGE[st]}>{t.state[st]}</GlassBadge>}
              <GlassMenu>
                <GlassMenuTrigger aria-label={t.moreFor(fileName(f))} className="h-9 w-9 shrink-0 px-0">
                  <HugeiconsIcon icon={MoreHorizontalIcon} />
                </GlassMenuTrigger>
                <GlassMenuContent align="end">
                  <GlassMenuItem onSelect={() => open(f, 'pdf')}><HugeiconsIcon icon={FileAttachmentIcon} /> {t.openPdf}</GlassMenuItem>
                  <GlassMenuItem onSelect={() => open(f, 'ports')}><HugeiconsIcon icon={File01Icon} /> {t.openPorts}</GlassMenuItem>
                  <GlassMenuItem onSelect={() => open(f, 'folder')}><HugeiconsIcon icon={FolderOpenIcon} /> {t.showInFolder}</GlassMenuItem>
                  <GlassMenuSeparator />
                  <GlassMenuItem destructive disabled={busy} onSelect={() => setFiles(files.filter((x) => x !== f))}>
                    <HugeiconsIcon icon={Delete02Icon} /> {t.remove}
                  </GlassMenuItem>
                </GlassMenuContent>
              </GlassMenu>
            </li>
          )
        })}
      </ul>

      {files.length > 0 && (
        <div className="border-t border-white/10 p-3">
          <GlassSlideToConfirm size="sm" className="w-full" disabled={busy} resetAfter={600} shimmer={false}
            fillClassName="bg-white text-neutral-900" pendingLabel={t.clearing} successLabel={t.cleared}
            onConfirm={() => {
              const before = files
              setFiles([])
              toast(t.listCleared, { duration: 12000, description: t.nDrawings(before.length), action: { label: t.undo, onAction: () => setFiles(before) } })
            }}>
            {t.slideClear}
          </GlassSlideToConfirm>
        </div>
      )}
    </aside>
  )
}
