/**
 * Builds src/renderer/src/data/eqlegends/epics.json: every class's epic quest as checklist steps,
 * with the items and the mobs/NPCs each step names.
 *
 *   npm run gen:epics                 # quest text from the scrape:quests cache, NPC pages cached
 *   npm run gen:epics -- --refresh    # re-fetch the NPC pages
 *
 * Network: only the NPC/mob pages the steps link (batched, 1 request per second, disk-cached).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { mobLocation, parseEpicChecklist, plainText } from './sources/epicPage'
import { isMobPage, parseMobPage } from './sources/mobPage'
import type { EpicData, EpicMob, EpicQuest } from '../src/shared/epics'

const API = 'https://eqlwiki.com/api.php'
const UA = 'everquest-companion/0.1 (personal quest tracker)'
const DELAY_MS = 1000
const BATCH = 50

const HERE = dirname(fileURLToPath(import.meta.url))
const QUEST_CACHE = resolve(HERE, 'sources/cache/quests')
const CACHE_DIR = resolve(HERE, 'sources/cache/epics')
const PAGES_PATH = resolve(CACHE_DIR, 'linked-pages.json')
const OUT_PATH = resolve(HERE, '../src/renderer/src/data/eqlegends/epics.json')

interface Page {
  title: string
  wikitext: string
  imageUrl?: string
}

interface ApiResponse {
  error?: { code?: string }
  query?: {
    normalized?: { from: string; to: string }[]
    redirects?: { from: string; to: string }[]
    pages?: {
      title: string
      revisions?: { slots: { main: { content: string } } }[]
      imageinfo?: { thumburl?: string; url?: string }[]
    }[]
  }
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

async function api(params: Record<string, string>): Promise<ApiResponse> {
  const url = `${API}?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params }).toString()}`
  let wait = 2000
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    const body = res.ok ? ((await res.json()) as ApiResponse) : null
    await sleep(DELAY_MS)
    if (body && body.error?.code !== 'maxlag') return body
    if (attempt >= 5 || (!body && res.status !== 429 && res.status < 500)) {
      throw new Error(`${String(res.status)} from eqlwiki`)
    }
    const retryAfter = Number(res.headers.get('retry-after'))
    await sleep(retryAfter > 0 ? retryAfter * 1000 : wait)
    wait *= 2
  }
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size))
  return out
}

/** The title a requested name ends up at, through the API's normalization and redirects. */
function resolvedTitle(res: ApiResponse, title: string): string {
  const normal = res.query?.normalized?.find((n) => n.from === title)?.to ?? title
  return res.query?.redirects?.find((r) => r.from === normal)?.to ?? normal
}

/** Requested title to its page, or null when the wiki has none. */
async function fetchPages(titles: string[]): Promise<Record<string, Page | null>> {
  const out: Record<string, Page | null> = {}
  for (const batch of chunks(titles, BATCH)) {
    const res = await api({
      action: 'query',
      prop: 'revisions',
      rvprop: 'content',
      rvslots: 'main',
      redirects: '1',
      titles: batch.join('|')
    })
    for (const title of batch) {
      const target = resolvedTitle(res, title)
      const page = res.query?.pages?.find((p) => p.title === target)
      const wikitext = page?.revisions?.[0]?.slots.main.content
      // Only mob pages are kept: the rest (zones, spells, quests) just need remembering as "not one".
      out[title] = wikitext !== undefined && isMobPage(wikitext) ? { title: target, wikitext } : null
    }
  }
  return out
}

function imageFile(wikitext: string): string | undefined {
  const m = /\|[ \t]*imagefilename[ \t]*=[ \t]*([^\n|}<]+)/i.exec(wikitext)
  const name = m?.[1]?.trim()
  return name && /\.(png|jpe?g|gif)$/i.test(name) ? name : undefined
}

/** Asks the wiki which picture files really exist, and for a thumbnail address of each. */
async function addImages(pages: Page[]): Promise<void> {
  const wanted = pages.filter((p) => imageFile(p.wikitext) !== undefined)
  for (const batch of chunks(wanted, BATCH)) {
    const titles = batch.map((p) => `File:${imageFile(p.wikitext) ?? ''}`)
    const res = await api({
      action: 'query',
      prop: 'imageinfo',
      iiprop: 'url',
      iiurlwidth: '240',
      titles: titles.join('|')
    })
    for (const [i, page] of batch.entries()) {
      const target = resolvedTitle(res, titles[i] ?? '')
      const info = res.query?.pages?.find((p) => p.title === target)?.imageinfo?.[0]
      const url = info?.thumburl ?? info?.url
      if (url) page.imageUrl = url
    }
  }
}

async function linkedPages(titles: string[]): Promise<Record<string, Page | null>> {
  const refresh = process.argv.includes('--refresh')
  const cache: Record<string, Page | null> =
    !refresh && existsSync(PAGES_PATH)
      ? (JSON.parse(readFileSync(PAGES_PATH, 'utf8')) as Record<string, Page | null>)
      : {}
  const missing = titles.filter((t) => cache[t] === undefined)
  if (missing.length > 0) {
    const fetched = await fetchPages(missing)
    await addImages(Object.values(fetched).filter((p): p is Page => p !== null))
    Object.assign(cache, fetched)
    mkdirSync(CACHE_DIR, { recursive: true })
    writeFileSync(PAGES_PATH, `${JSON.stringify(cache)}\n`)
  }
  return cache
}

function topCell(wikitext: string, label: string): string | undefined {
  const m = new RegExp(`${label}:\\s*'''[^\\n]*\\n\\|([^\\n]*)`, 'i').exec(wikitext)
  const text = plainText(m?.[1] ?? '')
  return text || undefined
}

interface Index {
  pageid: number
  title: string
}

function epicPages(): { title: string; className: string; wikitext: string }[] {
  const index = JSON.parse(readFileSync(resolve(QUEST_CACHE, 'quest-pages.json'), 'utf8')) as Index[]
  return index
    .filter((p) => p.title.endsWith(' Epic Quest'))
    .map((p) => ({
      title: p.title,
      className: p.title.replace(/ Epic Quest$/, ''),
      wikitext: readFileSync(resolve(QUEST_CACHE, `page-${String(p.pageid)}.wikitext`), 'utf8')
    }))
    .sort((a, b) => a.className.localeCompare(b.className))
}

async function main(): Promise<void> {
  const itemTitles = new Set(
    (JSON.parse(readFileSync(resolve(QUEST_CACHE, 'item-titles.json'), 'utf8')) as string[]).map((t) =>
      t.toLowerCase()
    )
  )
  const isItem = (title: string): boolean => itemTitles.has(title.toLowerCase())

  const parsed = epicPages().map((p) => ({ ...p, sections: parseEpicChecklist(p.wikitext) }))
  const stepLinks = parsed.flatMap((q) => q.sections.flatMap((s) => s.steps.flatMap((step) => step.links)))
  const candidates = new Set(stepLinks.filter((l) => !isItem(l)))
  const pages = await linkedPages([...candidates].sort())

  const mobs: Record<string, EpicMob> = {}
  const mobName = (link: string): string | null => {
    const page = pages[link]
    const entry = page ? parseMobPage(page.title, page.wikitext) : null
    if (!page || !entry) return null
    mobs[entry.name] = {
      page: page.title,
      level: entry.level,
      zone: entry.zones?.join(', '),
      location: mobLocation(page.wikitext),
      imageUrl: page.imageUrl
    }
    return entry.name
  }

  const itemDb = (
    JSON.parse(readFileSync(resolve(HERE, '../src/main/data/items.json'), 'utf8')) as {
      items: Record<string, { iconId?: number }>
    }
  ).items
  const rewardsOf = (wikitext: string): string[] =>
    [...(/==\s*Rewards?\s*==([\s\S]*?)\n==/i.exec(wikitext)?.[1] ?? '').matchAll(/\{\{:\s*([^}|]+?)\s*\}\}/g)].map(
      (m) => m[1] ?? ''
    )
  const iconsOf = (names: string[]): Record<string, number> =>
    Object.fromEntries(
      names.flatMap((name) => {
        const iconId = itemDb[name.toLowerCase()]?.iconId
        return iconId === undefined ? [] : [[name, iconId] as const]
      })
    )

  const quests: EpicQuest[] = parsed.map((q) => ({
    className: q.className,
    page: q.title,
    giver: topCell(q.wikitext, 'Quest Giver'),
    startZone: topCell(q.wikitext, 'Start Zone'),
    rewards: rewardsOf(q.wikitext),
    rewardIcons: iconsOf(rewardsOf(q.wikitext)),
    sections: q.sections.map((s) => ({
      title: s.title,
      steps: s.steps.map((step) => ({
        text: step.text,
        depth: step.depth,
        items: step.links.filter(isItem),
        mobs: step.links.flatMap((l) => (isItem(l) ? [] : (mobName(l) ?? [])))
      }))
    }))
  }))

  const questData = JSON.parse(
    readFileSync(resolve(HERE, '../src/renderer/src/data/eqlegends/quests.json'), 'utf8')
  ) as { scrapedAt: string }
  const data: EpicData = {
    scrapedAt: questData.scrapedAt,
    source: 'eqlwiki.com: the class epic quest pages',
    quests,
    mobs: Object.fromEntries(Object.entries(mobs).sort(([a], [b]) => a.localeCompare(b)))
  }
  writeFileSync(OUT_PATH, `${JSON.stringify(data, null, 1)}\n`)

  for (const q of quests) {
    const steps = q.sections.reduce((n, s) => n + s.steps.length, 0)
    console.log(`${q.className}: ${String(q.sections.length)} sections, ${String(steps)} steps`)
  }
  const withImage = Object.values(mobs).filter((m) => m.imageUrl).length
  console.log(`mobs: ${String(Object.keys(mobs).length)} (${String(withImage)} with a picture)`)
}

void main()
