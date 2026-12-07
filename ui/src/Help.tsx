import { GlassAccordion, GlassAccordionContent, GlassAccordionItem, GlassAccordionTrigger } from '@/components/liquid-glass/glass-accordion'

import { useT } from './i18n'

// The README's "how to read" and "common problems", as questions and answers.
export function Help() {
  const t = useT()
  return (
    <GlassAccordion variant="tiles" className="mx-auto max-w-2xl">
      {t.qa.map(([value, q, a]) => (
        <GlassAccordionItem key={value} value={value}>
          <GlassAccordionTrigger>{q}</GlassAccordionTrigger>
          <GlassAccordionContent>{a}</GlassAccordionContent>
        </GlassAccordionItem>
      ))}
    </GlassAccordion>
  )
}
