// Which classes this character has played, out of the class-combo intervals: each distinct
// combination once, newest first.

import { classDisplayName } from '@shared/spellLevels'
import { resolvedClasses, type ComboInterval } from '@shared/classCombo'

export interface PlayedClasses {
  /** display names, each once */
  classes: string[]
  /** each distinct combination, newest first, as display names */
  combos: string[][]
}

export function playedClasses(intervals: readonly ComboInterval[]): PlayedClasses {
  const combos = new Map<string, string[]>()
  for (let i = intervals.length - 1; i >= 0; i--) {
    const interval = intervals[i]
    if (!interval) continue
    const names = resolvedClasses(interval).map(classDisplayName)
    if (names.length > 0) combos.set([...names].sort().join(), names)
  }
  const list = [...combos.values()]
  return { classes: [...new Set(list.flat())], combos: list }
}
