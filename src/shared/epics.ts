// The shape of data/eqlegends/epics.json (written by scripts/gen-epics.ts).

export interface EpicStep {
  text: string
  depth: number
  /** item page titles the step names */
  items: string[]
  /** keys into EpicData.mobs */
  mobs: string[]
}

export interface EpicSection {
  title: string
  steps: EpicStep[]
}

export interface EpicQuest {
  /** the class's display name, as `classDisplayName` spells it */
  className: string
  page: string
  giver?: string
  startZone?: string
  rewards: string[]
  /** wiki icon id by reward name, for the rewards the item database knows */
  rewardIcons?: Partial<Record<string, number>>
  sections: EpicSection[]
}

export interface EpicMob {
  page: string
  level?: string
  zone?: string
  /** where in the zone, in the wiki's words: /loc pairs, a spawn chance or a landmark */
  location?: string
  imageUrl?: string
}

export interface EpicData {
  scrapedAt: string
  source: string
  quests: EpicQuest[]
  mobs: Record<string, EpicMob>
}

/** The quests to show: played classes first, in the order given, then the rest when asked. */
export function visibleEpics(data: EpicData, played: readonly string[], showAll: boolean): EpicQuest[] {
  const mine = played.flatMap((name) => data.quests.find((q) => q.className === name) ?? [])
  return showAll ? [...mine, ...data.quests.filter((q) => !played.includes(q.className))] : mine
}

/** Every item a quest's steps name, as written. */
export function epicItems(quest: EpicQuest): string[] {
  return quest.sections.flatMap((s) => s.steps.flatMap((t) => t.items))
}

/** One character's own ticks and unticks: class name, then step key. */
export type EpicMarks = Record<string, Record<string, boolean | undefined> | undefined>

export interface EpicStepView {
  key: string
  step: EpicStep
  done: boolean
}

export interface EpicSectionView {
  title: string
  steps: EpicStepView[]
}

/**
 * Does holding these items prove the step happened? Only for what a step says you receive or loot:
 * an item you are still holding to hand in proves the opposite.
 */
function provenByItems(step: EpicStep, holds: (item: string) => boolean): boolean {
  const text = step.text.toLowerCase()
  const at = text.search(/\b(receive[sd]?|loot(ed)?)\b/)
  if (at < 0) return false
  const gained = step.items.filter((item) => text.includes(item.toLowerCase(), at))
  return gained.length > 0 && gained.every(holds)
}

/** The steps nested under the one at `index`: everything deeper, up to the next that is not. */
function nestedUnder<T extends { step: EpicStep }>(steps: readonly T[], index: number): T[] {
  const depth = steps[index]?.step.depth ?? 0
  const rest = steps.slice(index + 1)
  const end = rest.findIndex((t) => t.step.depth <= depth)
  return end < 0 ? rest : rest.slice(0, end)
}

/**
 * A quest's steps with their keys and whether each is done. The player's own mark always wins,
 * and a step whose nested steps are all done is done too.
 */
export function epicProgress(
  quest: EpicQuest,
  marks: Readonly<Record<string, boolean | undefined>>,
  holds: (item: string) => boolean
): EpicSectionView[] {
  const seen = new Map<string, number>()
  return quest.sections.map((section) => {
    const steps = section.steps.map((step): EpicStepView => {
      // Text, not position, so a re-scrape that adds a step leaves the other ticks where they were.
      const base = `${section.title}|${step.text}`
      const n = seen.get(base) ?? 0
      seen.set(base, n + 1)
      const key = n === 0 ? base : `${base}|${String(n)}`
      return { key, step, done: marks[key] ?? provenByItems(step, holds) }
    })
    // Bottom up, so a nested parent is settled before the step above it asks.
    for (let i = steps.length - 1; i >= 0; i--) {
      const view = steps[i]
      if (!view || view.done || marks[view.key] !== undefined) continue
      const nested = nestedUnder(steps, i)
      view.done = nested.length > 0 && nested.every((t) => t.done)
    }
    return { title: section.title, steps }
  })
}

/**
 * The marks after the player ticks or unticks a step. Everything nested under it follows. Above
 * it, an untick unticks the parents, and a tick lifts their untick so they can complete again.
 */
export function markStep(
  sections: readonly EpicSectionView[],
  marks: Readonly<Record<string, boolean | undefined>>,
  key: string,
  done: boolean
): Record<string, boolean | undefined> {
  const next = { ...marks }
  for (const { steps } of sections) {
    const index = steps.findIndex((t) => t.key === key)
    if (index < 0) continue
    next[key] = done
    for (const t of nestedUnder(steps, index)) next[t.key] = done
    steps.slice(0, index).forEach((above, i) => {
      if (!nestedUnder(steps, i).some((t) => t.key === key)) return
      if (!done) next[above.key] = false
      else if (next[above.key] === false) next[above.key] = undefined
    })
  }
  return next
}

/** The marks after the player ticks or unticks the whole epic: every step says the same. */
export function markEpic(sections: readonly EpicSectionView[], done: boolean): Record<string, boolean> {
  return Object.fromEntries(sections.flatMap((s) => s.steps.map((t) => [t.key, done] as const)))
}

/** Every item named by a done step: a ticked step accounts for its items. */
export function doneItems(sections: readonly EpicSectionView[]): string[] {
  return sections.flatMap((s) => s.steps.filter((t) => t.done).flatMap((t) => t.step.items))
}

export function stepCounts(sections: EpicSectionView[]): { done: number; total: number } {
  const steps = sections.flatMap((s) => s.steps)
  return { done: steps.filter((s) => s.done).length, total: steps.length }
}

/** The sections to draw: without the done steps when asked, and without sections that empties. */
export function visibleSteps(sections: EpicSectionView[], hideDone: boolean): EpicSectionView[] {
  if (!hideDone) return sections
  return sections.flatMap((s) => {
    const steps = s.steps.filter((t) => !t.done)
    return steps.length > 0 ? [{ title: s.title, steps }] : []
  })
}
