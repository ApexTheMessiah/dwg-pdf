// The bridge to dwg_kat_pdf_app.pyw (its Api class), and what the page reads out of the run log.

export type Status = { lines: string[]; busy: boolean }
export type Result = { ok: boolean; reason?: string; done?: number }
export type Place = 'pdf' | 'ports' | 'word'
export type Output = 'pdf' | 'ports' | 'folder'
export type Options = { keepWord: boolean; lang: 'en' | 'tr' }
export type Api = {
  initial(): Promise<string[]>
  pick_files(): Promise<string[]>
  pick_folder(current: string[]): Promise<{ files: string[]; added: number | null }>
  run(paths: string[], options: Options): Promise<Result>
  port_report(options: Options): Promise<Result>
  status(): Promise<Status>
  open(place: Place): Promise<void>
  open_output(path: string, kind: Output): Promise<boolean>
}
declare global {
  interface Window { pywebview?: { api: Api } }
}

export const api = new Promise<Api>((resolve) => {
  if (window.pywebview?.api?.status) resolve(window.pywebview.api)
  else window.addEventListener('pywebviewready', () => resolve(window.pywebview!.api))
  if (import.meta.env.DEV) setTimeout(() => window.pywebview || import('./dev-api').then((m) => resolve(m.devApi)), 300)
})

// Read in both languages, whatever the setting: a log made before a switch stays on screen.
export const warn = (l: string) => /^(UYARI|WARNING|Error|Hata)\b/.test(l)
const failed = (l: string) => /^(Error|Hata):/.test(l)
const isPortsHead = (l: string) => l === 'Port raporu:' || l === 'Port report:'
// the same letters for a search in Turkish or English: tr lower case, then dotless ı as i ("WARNING" finds "warning")
const fold = (s: string) => s.toLocaleLowerCase('tr').replace(/ı/g, 'i')
export const head = (l: string) => /^\[\d+\/\d+\]/.test(l)
export const fileName = (p: string) => p.split(/[\\/]/).pop() ?? p
export const folderOf = (p: string) => p.split(/[\\/]/).slice(0, -1).join('\\')

export type State = 'Done' | 'Failed' | 'Busy'
/** Each drawing of the last run, by file name: how it went, and its outlet total ("TOPLAM: … = 110 uç", "TOTAL: … = 110 outlets"). */
export function drawings(lines: string[], busy: boolean) {
  const out = new Map<string, { state: State; outlets: number }>()
  let cur: string | null = null
  for (const l of lines) {
    if (head(l)) out.set((cur = l.replace(/^\[\d+\/\d+\] /, '')), { state: 'Done', outlets: 0 })
    else if (l === '') cur = null
    else if (cur && failed(l)) out.get(cur)!.state = 'Failed'
    else if (cur) out.get(cur)!.outlets += Number(/^(?:TOPLAM|TOTAL):.*= (\d+) (?:uç|outlets)$/.exec(l)?.[1] ?? 0)
  }
  if (busy && cur) out.get(cur)!.state = 'Busy'
  return out
}

export type View = 'all' | 'warnings' | 'ports'
/** The lines a log tab shows: every line, the warnings, or the port reports; each drawing's header stays. */
export function pick(lines: string[], view: View, find: string) {
  let ports = false
  const q = fold(find.trim())
  return lines.filter((l) => {
    if (isPortsHead(l)) return (ports = true) && view === 'all' && !q
    if (l === '' || head(l)) ports = false
    if (q) return head(l) || fold(l).includes(q)
    return view === 'all' || head(l) || (view === 'warnings' ? warn(l) : ports)
  })
}
