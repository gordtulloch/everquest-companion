/**
 * PURE epic-quest page parser (no network): the checklist half of an eqlwiki "<Class> Epic Quest"
 * page, turned into titled sections of steps. `scripts/gen-epics.ts` is the caller.
 */

export interface RawEpicStep {
  text: string
  /** nesting under the step above, 0 for a top-level step */
  depth: number
  /** wiki link targets named by this step, in order */
  links: string[]
}

export interface RawEpicSection {
  title: string
  steps: RawEpicStep[]
}

const H2 = /^==\s*([^=].*?)\s*==\s*$/
const AFTER_CHECKLIST = /walkthrough|checklist|resources|guides/i

/** The lines of the first checklist, up to the walkthrough (or second checklist) that follows it. */
function checklistLines(wikitext: string): string[] {
  const out: string[] = []
  let inside = false
  for (const line of wikitext.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const h = H2.exec(line)
    if (h) {
      const name = h[1] ?? ''
      if (!inside) inside = /checklist/i.test(name)
      else if (AFTER_CHECKLIST.test(name)) break
      if (inside && !/checklist/i.test(name)) out.push(line)
      continue
    }
    if (inside && /\{\{\s*end\s*\}\}/i.test(line)) continue
    if (inside) out.push(line)
  }
  return out
}

/** Wiki markup to the words a reader sees. Dashes are normalized to the app's plain hyphen. */
export function plainText(markup: string): string {
  return markup
    .replace(/\{\{:\s*([^}|]+?)\s*\}\}/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/[‒-―]-?/g, ' - ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A mob page's `| location =` field, which may run over several lines. */
export function mobLocation(wikitext: string): string | undefined {
  const m = /\n\|[ \t]*location[ \t]*=([\s\S]*?)(?=\n[ \t]*\||\n\}\}|$)/i.exec(wikitext)
  const text = plainText((m?.[1] ?? '').replace(/\n[ \t]*[*#:]+/g, '; '))
    .replace(/^[;, ]+|[;, ]+$/g, '')
  // "?" and "" are the page saying it does not know.
  return /[a-z0-9]/i.test(text) ? text : undefined
}

function links(markup: string): string[] {
  const out: string[] = []
  for (const m of markup.matchAll(/(?:\[\[|\{\{:)\s*([^\]|#{}<>]+?)\s*(?:#[^\]|}]*)?(?:\||\]\]|\}\})/g)) {
    const title = (m[1] ?? '').replace(/_/g, ' ')
    if (title && !/^(file|image|category)\s*:/i.test(title) && !out.includes(title)) out.push(title)
  }
  return out
}

/** A heading, or a line that is nothing but bold text. */
function sectionTitle(line: string): string | null {
  const heading = /^(={2,})\s*(.*?)\s*\1\s*$/.exec(line)
  if (heading) return plainText(heading[2] ?? '')
  const bold = /^\s*'''(.+?)'''\s*$/.exec(line)
  const text = bold ? plainText(bold[1] ?? '') : ''
  return text.length > 0 && text.length <= 80 ? text : null
}

export function parseEpicChecklist(wikitext: string): RawEpicSection[] {
  const sections: RawEpicSection[] = []
  let current: RawEpicSection = { title: 'Steps', steps: [] }
  const flush = (): void => {
    if (current.steps.length > 0) sections.push(current)
  }
  for (const line of checklistLines(wikitext)) {
    const title = sectionTitle(line)
    if (title !== null) {
      flush()
      current = { title, steps: [] }
      continue
    }
    const step = /^\s*([*#:]+)\s*(.*)$/.exec(line)
    if (!step) continue
    const body = step[2] ?? ''
    const text = plainText(body)
    if (text) current.steps.push({ text, depth: (step[1] ?? '*').length - 1, links: links(body) })
  }
  flush()
  return sections
}
