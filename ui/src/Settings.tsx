import { HugeiconsIcon } from '@hugeicons/react'
import { Settings02Icon } from '@hugeicons/core-free-icons'
import { useEffect, useState } from 'react'

import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import {
  GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover'

import { systemLang, useT, type Lang } from './i18n'

export type Prefs = { keepWord: boolean; openAfter: boolean; logSize: number; lang: Lang }

/** Settings kept in the window's own storage between runs of the app. */
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => {
    // saved before there was a language: follow Windows, as a new install does
    const defaults: Prefs = { keepWord: false, openAfter: false, logSize: 13, lang: systemLang() }
    try { return { ...defaults, ...JSON.parse(localStorage.getItem('prefs') ?? '{}') } } catch { return defaults }
  })
  useEffect(() => { localStorage.setItem('prefs', JSON.stringify(prefs)) }, [prefs])
  return [prefs, (p: Partial<Prefs>) => setPrefs((old) => ({ ...old, ...p }))] as const
}

export function Settings({ prefs, set }: { prefs: Prefs; set: (p: Partial<Prefs>) => void }) {
  const t = useT()
  return (
    <GlassPopover>
      <GlassPopoverTrigger aria-label={t.settings} className="w-12 px-0">
        <HugeiconsIcon icon={Settings02Icon} />
      </GlassPopoverTrigger>
      <GlassPopoverContent over="edge" align="end" className="w-80 p-5">
        <GlassPopoverTitle>{t.settings}</GlassPopoverTitle>
        <GlassPopoverDescription>{t.keptNote}</GlassPopoverDescription>
        <div className="mt-4 flex flex-col gap-4">
          <Switch label={t.keepWord} description={t.keepWordNote}
            color="#8e8e93" checked={prefs.keepWord} onChange={(keepWord) => set({ keepWord })} />
          <Switch label={t.openAfter} description={t.openAfterNote}
            color="#8e8e93" checked={prefs.openAfter} onChange={(openAfter) => set({ openAfter })} />
          <RangeSlider label={t.logSize} min={11} max={18} value={prefs.logSize} color="#ffffff"
            onChange={(logSize) => set({ logSize })} />
        </div>
        <GlassPopoverClose className="mt-4 w-full">{t.close}</GlassPopoverClose>
      </GlassPopoverContent>
    </GlassPopover>
  )
}
