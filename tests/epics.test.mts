import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseEpicChecklist } from '../scripts/sources/epicPage'
import { doneItems, epicProgress, markEpic, markStep, visibleEpics, visibleSteps, type EpicData, type EpicQuest } from '../src/shared/epics'

const PAGE = `== Checklist ==
{{CheckboxList}}
'''Gleaming Crested Shield'''
* [[Tainted Darksteel Shield]] - [[Kirak Vil]], Nektulos Forest.
:* Give to [[Elia the Pure|Elia]] for [[Gleaming Crested Shield]].
{{End}}
== Short Walkthrough ==
* not a checklist step`

test('an epic checklist parses into titled, nested steps with their links', () => {
  assert.deepEqual(parseEpicChecklist(PAGE), [
    {
      title: 'Gleaming Crested Shield',
      steps: [
        { text: 'Tainted Darksteel Shield - Kirak Vil, Nektulos Forest.', depth: 0, links: ['Tainted Darksteel Shield', 'Kirak Vil'] },
        { text: 'Give to Elia for Gleaming Crested Shield.', depth: 1, links: ['Elia the Pure', 'Gleaming Crested Shield'] }
      ]
    }
  ])
})

test('played classes lead, and the others appear only when asked for', () => {
  const quest = (className: string): EpicData['quests'][number] => ({ className, page: className, rewards: [], sections: [] })
  const data: EpicData = { scrapedAt: '', source: '', mobs: {}, quests: [quest('Bard'), quest('Cleric'), quest('Wizard')] }
  const names = (all: boolean): string[] => visibleEpics(data, ['Wizard', 'Berserker'], all).map((q) => q.className)
  assert.deepEqual(names(false), ['Wizard'])
  assert.deepEqual(names(true), ['Wizard', 'Bard', 'Cleric'])
})

const STEPS: EpicQuest = {
  className: 'Bard',
  page: 'Bard',
  rewards: [],
  sections: [
    {
      title: 'Page',
      steps: [
        { text: 'Talk to Konia, receive a Torch of Misty', depth: 0, items: ['Torch of Misty'], mobs: [] },
        { text: 'Give the Torch of Misty to Fajio, receive Torch of Ro', depth: 0, items: ['Torch of Misty', 'Torch of Ro'], mobs: [] },
        { text: 'Kill Blackwing', depth: 0, items: [], mobs: [] }
      ]
    }
  ]
}

test('a step is done when you hold what it gives you, and your own mark always wins', () => {
  const done = (marks: Record<string, boolean>, ...held: string[]): boolean[] =>
    epicProgress(STEPS, marks, (item) => held.includes(item))[0]?.steps.map((s) => s.done) ?? []
  assert.deepEqual(done({}), [false, false, false])
  // Holding the torch you still have to hand in does not finish the hand-in.
  assert.deepEqual(done({}, 'Torch of Misty'), [true, false, false])
  assert.deepEqual(done({}, 'Torch of Ro'), [false, true, false])
  assert.deepEqual(done({ 'Page|Kill Blackwing': true, 'Page|Talk to Konia, receive a Torch of Misty': false }, 'Torch of Misty'), [false, false, true])
})

test('hiding completed drops done steps, and the sections that leaves empty', () => {
  const view = epicProgress(STEPS, { 'Page|Kill Blackwing': true }, () => false)
  assert.equal(visibleSteps(view, false)[0]?.steps.length, 3)
  assert.equal(visibleSteps(view, true)[0]?.steps.length, 2)
  assert.deepEqual(visibleSteps(epicProgress(STEPS, {}, () => true), true)[0]?.steps.map((s) => s.step.text), ['Kill Blackwing'])
})

const NESTED: EpicQuest = {
  className: 'Bard',
  page: 'Bard',
  rewards: [],
  sections: [
    {
      title: 'P',
      steps: [
        ['top', 0],
        ['mid', 1],
        ['a', 2],
        ['b', 2],
        ['next', 0]
      ].map(([text, depth]) => ({ text: String(text), depth: Number(depth), items: [], mobs: [] }))
    }
  ]
}

test('ticking a step ticks what is under it, and ticking all of those ticks the step', () => {
  let marks: Record<string, boolean | undefined> = {}
  const view = (): ReturnType<typeof epicProgress> => epicProgress(NESTED, marks, () => false)
  const done = (): boolean[] => view()[0]?.steps.map((s) => s.done) ?? []
  const tick = (step: string, on: boolean): void => {
    marks = markStep(view(), marks, `P|${step}`, on)
  }
  tick('top', true)
  assert.deepEqual(done(), [true, true, true, true, false])
  tick('a', false)
  assert.deepEqual(done(), [false, false, false, true, false])
  tick('a', true)
  assert.deepEqual(done(), [true, true, true, true, false])
  tick('top', false)
  tick('a', true)
  assert.deepEqual(done(), [false, false, true, false, false])
  tick('b', true)
  assert.deepEqual(done(), [true, true, true, true, false])
})

test('the whole epic can be ticked and unticked at once', () => {
  const state = (on: boolean): boolean[] => {
    const marks = markEpic(epicProgress(NESTED, {}, () => false), on)
    return epicProgress(NESTED, marks, () => !on)[0]?.steps.map((s) => s.done) ?? []
  }
  assert.deepEqual(state(true), [true, true, true, true, true])
  assert.deepEqual(state(false), [false, false, false, false, false])
})

test('the items of ticked steps are accounted for, and no others', () => {
  const view = epicProgress(STEPS, { 'Page|Talk to Konia, receive a Torch of Misty': true }, () => false)
  assert.deepEqual(doneItems(view), ['Torch of Misty'])
})
