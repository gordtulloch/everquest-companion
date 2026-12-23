// The player's own step ticks, kept per character in localStorage.

import { useEffect, useState } from 'react'
import type { CharacterRef } from '@shared/types'
import type { EpicMarks } from '@shared/epics'

const MARKS_KEY = 'eq.epics.marks'

export interface EpicMarksState {
  marks: EpicMarks
  setMarks: (className: string, next: Record<string, boolean | undefined>) => void
}

function load(key: string): EpicMarks {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? '{}') as EpicMarks | null) ?? {}
  } catch {
    // An unreadable value degrades to no ticks.
    return {}
  }
}

export function useEpicMarks(): EpicMarksState {
  const [stored, setStored] = useState<{ key: string; marks: EpicMarks } | null>(null)

  useEffect(() => {
    const use = (c: CharacterRef | null): void => {
      const key = `${MARKS_KEY}.${c ? `${c.name}@${c.server}` : ''}`
      setStored({ key, marks: load(key) })
    }
    void window.eq.getCharacter().then(use)
    return window.eq.onCharacter(use)
  }, [])

  const setMarks = (className: string, next: Record<string, boolean | undefined>): void => {
    // Before the character is known there is nowhere honest to file the tick.
    if (!stored) return
    const marks = { ...stored.marks, [className]: next }
    localStorage.setItem(stored.key, JSON.stringify(marks))
    setStored({ key: stored.key, marks })
  }

  return { marks: stored?.marks ?? {}, setMarks }
}
