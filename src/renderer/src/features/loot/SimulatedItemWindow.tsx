// The drill-down's item window with the upgrade slider: this one item's numbers at any +N.

import { type JSX, useMemo, useState } from 'react'
import { Box, Stack } from '@mui/material'
import { itemTierFromName, parseStatsBlock } from '@shared/itemStats'
import { scaleStatBlock, upgradeStateForTier, type ItemUpgradeState } from '@shared/itemUpgrade'
import { ItemWindow, type ItemWindowProps } from '../../lib/ItemWindow'
import { observedTierOf, useItemTiers } from '../../lib/ObservedItemWindow'
import UpgradeSlider from '../gear/UpgradeSlider'

/** Mount with `key={item}`, so a pick made on one item never carries to the next. */
export function SimulatedItemWindow(props: ItemWindowProps): JSX.Element {
  const { name, stats, rawStats } = props
  const observed = observedTierOf(useItemTiers(), name)
  const [picked, setPicked] = useState<ItemUpgradeState | null>(null)
  const block = useMemo(() => stats ?? (rawStats ? parseStatsBlock(rawStats) : undefined), [stats, rawStats])
  // Until the player moves it, the slider sits where their own copy is.
  const state = picked ?? upgradeStateForTier(itemTierFromName(name) ?? observed)
  // Only something you can wear can be upgraded.
  const gear = block?.slot ? block : undefined
  const shown = useMemo(() => (gear && state.full > 0 ? scaleStatBlock(gear, state) : block), [gear, block, state])
  return (
    <Stack spacing={1}>
      {gear && (
        <Box>
          <UpgradeSlider state={state} onChange={setPicked} wrap title="The item's stats at this upgrade state." />
        </Box>
      )}
      <ItemWindow {...props} stats={shown} observedTier={observed} simulatedTier={picked?.full} />
    </Stack>
  )
}
