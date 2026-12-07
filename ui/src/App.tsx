import { HugeiconsIcon } from '@hugeicons/react'
import {
  Analytics01Icon, ArrowDown01Icon, FileAddIcon, FileAttachmentIcon, FolderAddIcon, FolderOpenIcon, HelpCircleIcon, PlayIcon, Search01Icon,
} from '@hugeicons/core-free-icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import {
  GlassActionButton, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator, GlassCard, GlassTabs,
} from '@/components/liquid-glass'
import {
  createConfirm, GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog'
import {
  GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuSeparator, GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'

import { api, drawings, fileName, head, pick, warn, type Api, type Result, type View } from './api'
import { Drawings } from './Drawings'
import { Help } from './Help'
import { LangContext, TEXT, type Lang } from './i18n'
import { Settings, usePrefs } from './Settings'

/** The page under the glass: graphite, a drafting grid of plain 1 px lines (the glass bends them) and a soft light from above. */
function Drafting() {
  const lines = (n: number, side: 'left' | 'top') =>
    Array.from({ length: n }, (_, i) => (
      <span key={side + i} className={`absolute ${side === 'left' ? 'inset-y-0 w-px' : 'inset-x-0 h-px'} ${i % 4 ? 'bg-white/[0.045]' : 'bg-white/[0.09]'}`}
        style={{ [side]: i * 32 }} />
    ))
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-[#0c0d10]">
      {lines(80, 'left')}
      {lines(50, 'top')}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(70rem 36rem at 50% -12%, rgba(255,255,255,0.10), transparent 70%), radial-gradient(90rem 60rem at 50% 50%, transparent 55%, rgba(0,0,0,0.55))' }} />
    </div>
  )
}

function Stat({ label, value, note, children }: { label: string; value: string; note: string; children?: React.ReactNode }) {
  return (
    <GlassCard className="relative flex h-24 flex-col justify-between rounded-3xl px-5 py-4">
      <span className="text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
        <span className="truncate text-xs text-white/55">{note}</span>
      </span>
      {children}
    </GlassCard>
  )
}

const ask = createConfirm()
// a grey sweep, for the end of a good run: deep, vivid, light, pale
const GREYS = ['#16171b', '#4b4e57', '#b9bcc4', '#f2f3f5']

export function App() {
  const [files, setFiles] = useState<string[]>([])
  const [off, setOff] = useState<Set<string>>(new Set()) // unticked: stay in the list, left out of Run
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>('all')
  const [find, setFind] = useState('')
  const [help, setHelp] = useState(false)
  const [same, setSame] = useState<string[]>([])
  const [prefs, setPrefs] = usePrefs()
  const t = TEXT[prefs.lang]
  const end = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    const s = await (await api).status()
    setLog(s.lines)
    return s.busy
  }, [])

  useEffect(() => {
    api.then(async (a) => {
      setFiles(await a.initial())
      setBusy(await refresh())
    })
  }, [refresh])

  // while a job runs, read its log every half second
  useEffect(() => {
    if (!busy) return
    const t = setInterval(refresh, 500)
    return () => clearInterval(t)
  }, [busy, refresh])

  // a block body: WebView2's scrollIntoView returns a value, and React takes a returned value for a cleanup
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [log, view])

  const pickNew = (ps: string[]) => { if (ps.length) { setFiles(ps); setOff(new Set()) } }

  // a job: mark busy, wait for Python to finish it, read the final log, say how it went
  const job = async (work: (a: Api) => Promise<Result>, from?: Element | null) => {
    setBusy(true)
    setHelp(false)
    try {
      const r = await work(await api)
      if (r.ok && r.done) {
        toast.success(t.drawingsDone(r.done), { description: t.whereOutputs })
        if (prefs.openAfter) (await api).open('pdf')
        // the run is over: a grey wave turns the log to the port reports
        const turn = () => flushSync(() => { setView('ports'); setFind('') })
        if (!from || !sweepPage({ ...sweepFrom(from, 'center'), work: Promise.resolve(), change: turn, colors: GREYS })) turn()
      }
      if (!r.ok && r.done !== undefined) toast.error(r.reason ?? t.failed, { description: t.failedText })
      if (!r.ok) throw new Error(r.reason)
    } finally {
      setBusy(await refresh())
    }
  }

  const run = async () => {
    let paths = files.filter((f) => !off.has(f))
    // outputs are named after the file name: two of the same name would overwrite each other
    const stem = (f: string) => fileName(f).replace(/\.[^.]+$/, '').toLocaleUpperCase('tr')
    const count = new Map<string, number>()
    for (const f of paths) count.set(stem(f), (count.get(stem(f)) ?? 0) + 1)
    const twins = paths.filter((f) => count.get(stem(f))! > 1)
    if (twins.length) {
      setSame(twins)
      if (!(await ask())) throw new Error('same names')
      const seen = new Set<string>()
      paths = paths.filter((f) => !seen.has(stem(f)) && !!seen.add(stem(f)))
      setFiles(files.filter((f) => !twins.includes(f) || paths.includes(f)))
    }
    return job((a) => a.run(paths, { keepWord: prefs.keepWord, lang: prefs.lang }), document.querySelector('[data-run]'))
  }

  const states = useMemo(() => drawings(log, busy), [log, busy])
  const shown = useMemo(() => pick(log, view, find), [log, view, find])
  const ran = log.some(head)
  const warnings = log.filter(warn).length
  const outlets = [...states.values()].reduce((n, d) => n + d.outlets, 0)
  const ticked = files.length - off.size

  return (
    <LangContext.Provider value={prefs.lang}>
    <div className="relative isolate grid h-full grid-rows-[auto_auto_minmax(0,1fr)] gap-4 p-5 text-white">
      <Drafting />

      <header className="flex items-center gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="text-[22px] font-semibold tracking-tight">DWG Kat PDF</h1>
          <p className="truncate text-xs text-white/55">{t.subtitle}</p>
        </div>

        <GlassButtonGroup aria-label={t.pickGroup} size="lg" material="clear" disabled={busy}>
          <GlassButtonGroupItem onClick={async () => pickNew(await (await api).pick_files())}>
            <HugeiconsIcon icon={FileAddIcon} /> {t.browse}
          </GlassButtonGroupItem>
          <GlassButtonGroupItem onClick={async () => {
            const r = await (await api).pick_folder(files)
            if (r.added === 0) toast.info(t.noNew, { description: t.noNewText })
            setFiles(r.files)
          }}>
            <HugeiconsIcon icon={FolderAddIcon} /> {t.folder}
          </GlassButtonGroupItem>
          <GlassButtonGroupSeparator />
          <GlassButtonGroupItem onClick={() => job((a) => a.port_report({ keepWord: prefs.keepWord, lang: prefs.lang })).catch(() => {})}>
            <HugeiconsIcon icon={Analytics01Icon} /> {t.portReport}
          </GlassButtonGroupItem>
        </GlassButtonGroup>

        <GlassDropdownMenu>
          <GlassDropdownMenuTrigger className="h-12 px-5 text-[15px]">
            <HugeiconsIcon icon={FolderOpenIcon} /> {t.open}
            <HugeiconsIcon icon={ArrowDown01Icon} className="opacity-60" />
          </GlassDropdownMenuTrigger>
          <GlassDropdownMenuContent>
            <GlassDropdownMenuItem onSelect={async () => (await api).open('pdf')}>
              <HugeiconsIcon icon={FolderOpenIcon} /> {t.pdfFolder}
            </GlassDropdownMenuItem>
            <GlassDropdownMenuItem onSelect={async () => (await api).open('ports')}>
              <HugeiconsIcon icon={FolderOpenIcon} /> {t.portFolder}
            </GlassDropdownMenuItem>
            <GlassDropdownMenuSeparator />
            <GlassDropdownMenuItem onSelect={async () => (await api).open('word')}>
              <HugeiconsIcon icon={FileAttachmentIcon} /> {t.wordReport}
            </GlassDropdownMenuItem>
          </GlassDropdownMenuContent>
        </GlassDropdownMenu>

        <GlassTabs aria-label={t.language} size="lg" highlightClassName="bg-white/15" value={prefs.lang}
          onValueChange={(lang) => setPrefs({ lang: lang as Lang })}
          options={[{ value: 'en', label: 'EN' }, { value: 'tr', label: 'TR' }]} />

        <Settings prefs={prefs} set={setPrefs} />

        <GlassActionButton data-run size="lg" material="tinted" className="ml-1 bg-white text-neutral-900"
          icon={<HugeiconsIcon icon={PlayIcon} />} disabled={!ticked}
          pendingLabel={t.running} successLabel={t.done} errorLabel={t.notDone} resetAfter={2500}
          onAction={run}>
          {t.run(ticked && ticked < files.length ? ticked : null)}
        </GlassActionButton>
      </header>

      <section className="grid grid-cols-3 gap-3" aria-label={t.summary}>
        <Stat label={t.drawings} value={String(ticked)} note={files.length ? (off.size ? t.ofTicked(files.length) : t.inList) : t.nonePicked} />
        <Stat label={t.warnings} value={ran ? String(warnings) : '—'} note={ran ? t.lastRun : t.afterRun} />
        <Stat label={t.outlets} value={ran && outlets ? String(outlets) : '—'} note={ran && outlets ? t.counted : t.afterRun}>
          {ran && outlets > 0 && (
            <div className="absolute top-3 right-3">
              <GlassPopover>
                <GlassPopoverTrigger className="h-8 px-3 text-xs">{t.byDrawing}</GlassPopoverTrigger>
                <GlassPopoverContent over="edge" align="end" className="w-96 p-5">
                  <GlassPopoverTitle>{t.outletsByDrawing}</GlassPopoverTitle>
                  <ul className="mt-3 flex max-h-64 flex-col gap-1.5 overflow-auto text-sm">
                    {[...states].map(([n, d]) => (
                      <li key={n} className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-white/80">{n}</span>
                        <span className="shrink-0 font-semibold tabular-nums">{d.state === 'Failed' ? t.failedShort : d.outlets}</span>
                      </li>
                    ))}
                  </ul>
                  <GlassPopoverClose className="mt-4 w-full">{t.close}</GlassPopoverClose>
                </GlassPopoverContent>
              </GlassPopover>
            </div>
          )}
        </Stat>
      </section>

      <main className="grid min-h-0 grid-cols-[minmax(280px,360px)_minmax(0,1fr)] gap-3">
        <Drawings files={files} setFiles={setFiles} off={off} setOff={setOff} states={states} log={log} busy={busy}
          onFind={(l) => { setHelp(false); setView('warnings'); setFind(l) }} />

        <section className="flex min-h-0 flex-col rounded-3xl border border-white/10 bg-[#121317]/55">
          <div className="flex h-16 items-center gap-2 px-5">
            <span className="mr-auto text-sm font-semibold">{help ? t.help : t.log}</span>
            {!help && (
              <>
                <GlassInput size="md" className="w-52" placeholder={t.findLog} clearLabel={t.clear} value={find}
                  onValueChange={(v: string) => setFind(v)} start={<HugeiconsIcon icon={Search01Icon} size={16} className="opacity-60" />} />
                <GlassTabs aria-label={t.show} size="md" value={view} onValueChange={(v) => setView(v as View)} highlightClassName="bg-white/15"
                  options={[{ value: 'all', label: t.all }, { value: 'warnings', label: t.warnings }, { value: 'ports', label: t.portTab }]} />
              </>
            )}
            <GlassButton size="md" tint={0.3} icon={<HugeiconsIcon icon={HelpCircleIcon} />} iconPosition="start" onClick={() => setHelp(!help)}>
              {help ? t.backToLog : t.help}
            </GlassButton>
          </div>
          <div className="min-h-0 flex-1 overflow-auto border-t border-white/10 px-5 py-4">
            {help || (!log.length && !busy) ? (
              <div className="py-2">
                {!help && <p className="mb-4 text-center text-sm text-white/55">{t.start}</p>}
                <Help />
              </div>
            ) : (
              <div className="font-[Consolas,ui-monospace,monospace] leading-relaxed" style={{ fontSize: prefs.logSize }}>
                {shown.map((l, i) => (
                  <div key={i} className={`min-h-[1lh] whitespace-pre-wrap ${warn(l) ? 'text-rose-300' : head(l) ? 'mt-1 font-semibold text-white' : 'text-white/75'}`}>
                    {l}
                  </div>
                ))}
                {busy && <div className="animate-pulse text-white/50">{t.working}</div>}
                <div ref={end} />
              </div>
            )}
          </div>
        </section>
      </main>

      <GlassDialog alert controller={ask.controller}>
        <GlassDialogContent>
          <GlassDialogTitle>{t.sameTitle(same.length)}</GlassDialogTitle>
          <GlassDialogDescription>
            {t.sameText([...new Set(same.map(fileName))].join(', '))}
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose>{t.cancel}</GlassDialogClose>
            <GlassDialogClose variant="solid" value="confirm">{t.keepFirst}</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassToaster side="bottom" align="end" title={t.runs} />
    </div>
    </LangContext.Provider>
  )
}
