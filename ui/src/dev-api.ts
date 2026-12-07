// `npm run dev` in a plain browser has no Python behind it: this stands in for it, to work on the look.
import type { Options } from './api'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let lines: string[] = []
let busy = false
const picked = ['C:\\Projeler\\Ofis A Blok.dwg', 'C:\\Projeler\\Hastane\\Hastane Ek Bina.dwg']

export const devApi = {
  initial: async () => [] as string[],
  pick_files: async () => picked,
  pick_folder: async (cur: string[]) => {
    const files = [...new Set([...cur, ...picked, 'C:\\Projeler\\Depo.dwg'])]
    return { files, added: files.length - cur.length }
  },
  open: async () => {},
  open_output: async () => false,
  status: async () => ({ lines, busy }),
  port_report: async () => ({ ok: true }),
  run: async (paths: string[], options?: Options) => {
    const en = options?.lang === 'en'
    busy = true
    lines = []
    for (const [i, p] of paths.entries()) {
      lines = [...lines, `[${i + 1}/${paths.length}] ${p.split('\\').pop()}`]
      await wait(900)
      const [a, b, c] = [[18, 14, 22], [31, 27, 12], [9, 6, 4]][i % 3]
      lines = [...lines, `${en ? 'Folder' : 'Klasör'}: C:\\Users\\x\\Downloads\\DWG Kat PDF\\pdf\\${p.split('\\').pop()!.replace(/\.dwg$/, '')}`,
        ...(i === 1 ? (en ? ['WARNING A: repeated -> A-07', 'WARNING 2. KAT: 1 outlet symbols, 0 labels written beside them']
          : ['UYARI A: tekrar eden -> A-07', 'UYARI 2. KAT: 1 uç sembolü var, yanlarında 0 etiket yazıyor']) : []),
        en ? 'Port report:' : 'Port raporu:', `ZEMİN KAT: ${a}A ${c}B  (AP 2: B-01 B-02)`, `1. KAT: ${b}A  (AP 1; PD 1)`, `2. KAT: ${c}A ${a}B  (AP 2)`,
        `${en ? 'TOTAL' : 'TOPLAM'}: ${a + b + c}A ${a + c}B  (AP 5; PD 1)  = ${2 * a + b + 2 * c} ${en ? 'outlets' : 'uç'}`, '']
    }
    busy = false
    return { ok: true, done: paths.length }
  },
}
