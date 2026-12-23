// The Epics tab: each played class's epic quest, one open at a time, with the items you hold
// ticked off. Quest text is committed data (scripts/gen-epics.ts).

import { type JSX, useMemo, useState } from 'react'
import { Alert, Box, Checkbox, FormControlLabel, Stack, Typography } from '@mui/material'
import { visibleEpics, type EpicData } from '@shared/epics'
import epicsJson from '../../data/eqlegends/epics.json'
import { useProgress } from '../posky/useProgress'
import { useComboIntervals } from '../profiles/ClassComboData'
import EpicQuestPanel, { type EpicLinks } from './EpicQuestPanel'
import { playedClasses } from './epicClasses'
import { useEpicMarks } from './epicMarks'

const EPICS: EpicData = epicsJson
const NO_MARKS = {}

const OPEN_KEY = 'eq.epics.open'
const ALL_KEY = 'eq.epics.all'
const HIDE_KEY = 'eq.epics.hideDone'

function StoredCheckbox({ label, testId, checked, onChange }: { label: string; testId: string; checked: boolean; onChange: (next: boolean) => void }): JSX.Element {
  return (
    <FormControlLabel
      control={<Checkbox data-testid={testId} checked={checked} onChange={(e) => onChange(e.target.checked)} />}
      label={label}
    />
  )
}

function useStoredFlag(key: string): [boolean, (next: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem(key) === '1')
  return [
    on,
    (next) => {
      localStorage.setItem(key, next ? '1' : '0')
      setOn(next)
    }
  ]
}

export default function EpicsView({ onOpenMob, onOpenLoot }: EpicLinks): JSX.Element {
  const intervals = useComboIntervals()
  const { inventoryRows } = useProgress()
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) ?? '')
  const [showAll, setShowAll] = useStoredFlag(ALL_KEY)
  const [hideDone, setHideDone] = useStoredFlag(HIDE_KEY)
  const { marks, setMarks } = useEpicMarks()

  const played = useMemo(() => playedClasses(intervals), [intervals])
  const held = useMemo(() => {
    const keys = new Set<string>()
    for (const row of inventoryRows) if (row.net > 0) keys.add(row.key)
    return keys
  }, [inventoryRows])

  const quests = visibleEpics(EPICS, played.classes, showAll)

  const toggle = (className: string, next: boolean): void => {
    const value = next ? className : ''
    localStorage.setItem(OPEN_KEY, value)
    setOpen(value)
  }

  return (
    <Stack spacing={2} data-testid="epics-view">
      <Stack direction="row" alignItems="center" spacing={2} useFlexGap flexWrap="wrap">
        <Typography variant="body2" color="text.secondary">
          {played.combos.map((c) => c.join(' / ')).join('  ·  ')}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <StoredCheckbox label="Hide completed" testId="epics-hide-done" checked={hideDone} onChange={setHideDone} />
        <StoredCheckbox label="Show every class" testId="epics-all-classes" checked={showAll} onChange={setShowAll} />
      </Stack>
      {quests.length === 0 && (
        <Alert severity="info">
          No epic to show for your classes yet. Type /who in game so your classes are known, or tick Show
          every class.
        </Alert>
      )}
      <Box>
        {quests.map((quest) => (
          <EpicQuestPanel
            key={quest.className}
            quest={quest}
            mobs={EPICS.mobs}
            held={held}
            marks={marks[quest.className] ?? NO_MARKS}
            hideDone={hideDone}
            onMarks={(next) => setMarks(quest.className, next)}
            open={open === quest.className}
            onToggle={(next) => toggle(quest.className, next)}
            onOpenMob={onOpenMob}
            onOpenLoot={onOpenLoot}
          />
        ))}
      </Box>
    </Stack>
  )
}
