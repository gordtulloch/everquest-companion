import { type JSX, useState } from 'react'
import { Accordion, AccordionDetails, AccordionSummary, Box, Checkbox, Chip, Stack, Typography } from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {
  doneItems,
  epicItems,
  epicProgress,
  markEpic,
  markStep,
  stepCounts,
  visibleSteps,
  type EpicData,
  type EpicMob,
  type EpicQuest,
  type EpicSectionView,
  type EpicStepView
} from '@shared/epics'
import { cachedImageUrl } from '../../lib/imageUrl'
import { itemIconUrl } from '../../lib/ItemWindow'
import { itemCountKey } from '../../lib/itemName'
import type { MobTarget } from '../mobs/mobTarget'

export interface EpicLinks {
  onOpenMob: (t: MobTarget) => void
  onOpenLoot: (item?: string) => void
}

interface PanelProps extends EpicLinks {
  quest: EpicQuest
  mobs: EpicData['mobs']
  /** item counting keys the character holds */
  held: ReadonlySet<string>
  /** this character's own ticks for this quest, by step key */
  marks: Readonly<Record<string, boolean | undefined>>
  hideDone: boolean
  /** this quest's marks, replaced whole */
  onMarks: (next: Record<string, boolean | undefined>) => void
  open: boolean
  onToggle: (open: boolean) => void
}

function ItemChip({ name, held, onOpenLoot }: { name: string; held: boolean } & Pick<EpicLinks, 'onOpenLoot'>): JSX.Element {
  return (
    <Chip
      size="small"
      data-testid="epic-item"
      data-held={held}
      color={held ? 'success' : 'default'}
      variant={held ? 'filled' : 'outlined'}
      icon={held ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />}
      label={name}
      onClick={() => onOpenLoot(name)}
    />
  )
}

function MobCard({ name, mob, onOpenMob }: { name: string; mob: EpicMob | undefined } & Pick<EpicLinks, 'onOpenMob'>): JSX.Element {
  const [broken, setBroken] = useState(false)
  const facts = [mob?.level && `Level ${mob.level}`, mob?.zone].filter(Boolean).join(' · ')
  return (
    <Box
      component="button"
      type="button"
      onClick={() => onOpenMob({ mob: name })}
      sx={{ width: 180, p: 0.5, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'transparent', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
    >
      {mob?.imageUrl && !broken && (
        <Box
          component="img"
          src={cachedImageUrl(mob.imageUrl)}
          alt={name}
          loading="lazy"
          onError={() => setBroken(true)}
          sx={{ width: '100%', height: 96, objectFit: 'contain', display: 'block' }}
        />
      )}
      <Typography variant="caption" component="div" fontWeight={600}>
        {name}
      </Typography>
      <Typography variant="caption" component="div" color="text.secondary">
        {facts}
      </Typography>
      {mob?.location && (
        <Typography variant="caption" component="div" data-testid="epic-mob-location">
          Location: {mob.location}
        </Typography>
      )}
    </Box>
  )
}

type StepRowProps = { view: EpicStepView; onMark: (stepKey: string, done: boolean) => void } & Pick<PanelProps, 'mobs' | 'held' | 'onOpenMob' | 'onOpenLoot'>

function StepRow({ view, mobs, held, onMark, onOpenMob, onOpenLoot }: StepRowProps): JSX.Element {
  const { step, done, key } = view
  return (
    <Box data-testid="epic-step" data-done={done} sx={{ pl: step.depth * 3 }}>
      <Stack direction="row" alignItems="flex-start" spacing={0.5}>
        <Checkbox
          size="small"
          checked={done}
          onChange={(e) => onMark(key, e.target.checked)}
          slotProps={{ input: { 'aria-label': `Done: ${step.text}` } }}
          sx={{ p: 0.25 }}
        />
        <Typography variant="body2" color={done ? 'text.secondary' : 'text.primary'} sx={{ pt: 0.25 }}>
          {step.text}
        </Typography>
      </Stack>
      {step.items.length > 0 && (
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.75} sx={{ mt: 0.5 }}>
          {step.items.map((item) => (
            <ItemChip key={item} name={item} held={held.has(itemCountKey(item))} onOpenLoot={onOpenLoot} />
          ))}
        </Stack>
      )}
      {step.mobs.length > 0 && (
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.75} sx={{ mt: 0.5 }}>
          {step.mobs.map((name) => (
            <MobCard key={name} name={name} mob={mobs[name]} onOpenMob={onOpenMob} />
          ))}
        </Stack>
      )}
    </Box>
  )
}

function StepList({ sections, ...rest }: { sections: EpicSectionView[] } & Omit<StepRowProps, 'view'>): JSX.Element {
  if (sections.length === 0) return <Typography variant="body2">Every step is done.</Typography>
  return (
    <Stack spacing={2}>
      {sections.map((section, i) => (
        <Stack key={`${section.title}-${String(i)}`} spacing={1.25}>
          <Typography variant="subtitle2" color="primary">
            {section.title}
          </Typography>
          {section.steps.map((view) => (
            <StepRow key={view.key} view={view} {...rest} />
          ))}
        </Stack>
      ))}
    </Stack>
  )
}

function stepSummary(sections: EpicSectionView[]): string {
  const { done, total } = stepCounts(sections)
  return `${String(done)} of ${String(total)} steps done`
}

function RewardIcon({ name, iconId }: { name: string; iconId: number }): JSX.Element | null {
  const [broken, setBroken] = useState(false)
  if (broken) return null
  return (
    <Box
      component="img"
      data-testid="epic-reward-icon"
      src={itemIconUrl(iconId)}
      alt={name}
      title={name}
      onError={() => setBroken(true)}
      sx={{ width: 40, height: 40, display: 'block' }}
    />
  )
}

function RewardIcons({ quest }: { quest: EpicQuest }): JSX.Element {
  return (
    <Stack direction="row" spacing={0.5} sx={{ mr: 1.5, alignSelf: 'center' }}>
      {quest.rewards.map((name) => {
        const iconId = quest.rewardIcons?.[name]
        return iconId === undefined ? null : <RewardIcon key={name} name={name} iconId={iconId} />
      })}
    </Stack>
  )
}

function EpicCheckbox({ className, progress, onMarks }: { className: string; progress: EpicSectionView[] } & Pick<PanelProps, 'onMarks'>): JSX.Element {
  const { done, total } = stepCounts(progress)
  return (
    <Checkbox
      data-testid={`epic-complete-${className}`}
      checked={total > 0 && done === total}
      indeterminate={done > 0 && done < total}
      disabled={total === 0}
      onChange={(e) => onMarks(markEpic(progress, e.target.checked))}
      title="Mark the whole epic complete"
      slotProps={{ input: { 'aria-label': `Mark the whole ${className} epic complete` } }}
      sx={{ mt: 1 }}
    />
  )
}

function heldSummary(quest: EpicQuest, held: ReadonlySet<string>): string {
  const keys = new Set(epicItems(quest).map(itemCountKey))
  let have = 0
  for (const key of keys) if (held.has(key)) have++
  return `${String(have)} of ${String(keys.size)} quest items held`
}

export default function EpicQuestPanel({ quest, open, onToggle, marks, onMarks, hideDone, ...rest }: PanelProps): JSX.Element {
  const progress = epicProgress(quest, marks, (item) => rest.held.has(itemCountKey(item)))
  // What the inventory shows, plus what the ticked steps account for.
  const held = new Set([...rest.held, ...doneItems(progress).map(itemCountKey)])
  return (
    <Stack direction="row" alignItems="flex-start">
      <EpicCheckbox className={quest.className} progress={progress} onMarks={onMarks} />
      <Accordion
        data-testid={`epic-quest-${quest.className}`}
        expanded={open}
        onChange={(_e, next) => onToggle(next)}
        slotProps={{ transition: { unmountOnExit: true } }}
        disableGutters
        sx={{ flex: 1, minWidth: 0 }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <RewardIcons quest={quest} />
          <Box>
            <Typography variant="subtitle1">
              {quest.className}
              {quest.rewards.length > 0 ? ` - ${quest.rewards.join(', ')}` : ''}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {stepSummary(progress)} · {heldSummary(quest, held)}
              {quest.giver ? ` · Starts with ${quest.giver}` : ''}
              {quest.startZone ? ` in ${quest.startZone}` : ''}
            </Typography>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <StepList
            sections={visibleSteps(progress, hideDone)}
            onMark={(key, done) => onMarks(markStep(progress, marks, key, done))}
            {...rest}
            held={held}
          />
        </AccordionDetails>
      </Accordion>
    </Stack>
  )
}
