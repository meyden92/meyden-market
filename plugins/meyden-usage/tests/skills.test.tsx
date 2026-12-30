import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import { isSameSkill, skillDetail } from '../hooks/register'

const NOW = Date.parse('2026-12-30T14:03:00')
const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

const PANE = {
  plugin: 'meyden-usage',
  component: 'Pane',
  requestId: 'meyden-usage-skills',
  viewport: { columns: 120, rows: 60 },
  props: { title: 'Skills loaded', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const row = (props: object) => ({
  plugin: 'meyden-usage',
  component: 'ToolUse',
  props: { tool_use_id: 't1', tool: 'Skill', input: { skill: 'tdd' }, isRunning: false, isErrored: false, isInterrupted: false, ...props },
}) as const

const EXPLORER = { id: 'a1', type: 'explorer', description: 'find auth', status: 'running' }
const TEXT = 'x'.repeat(4000)

// Answers what the skill hooks call; returns the transcript lines they log
const stubs = (on: On, agents: object[] = []) => {
  const logged: string[] = []
  mock.clock(on, { now: NOW })
  on('agent.list', () => ({ value: agents as never }))
  on('ui.log', ($, e) => (logged.push(e.text), { value: undefined }))
  on('skill.prompt', ($, e) => ({ text: e.text }))
  on('command.run', () => ({}))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['original row'] }))
  return logged
}

const expand = (skill: string) => ({ skill, text: TEXT, source: 'plugin', frontmatter: {} }) as const

test('a skill name matches with and without its plugin prefix', () => {
  expect(isSameSkill('tdd', 'meyden-devflow:tdd')).toBe(true)
  expect(isSameSkill('meyden-devflow:tdd', 'tdd')).toBe(true)
  expect(isSameSkill('a:tdd', 'b:tdd')).toBe(false)
  expect(isSameSkill('add', 'tdd')).toBe(false)
})

test('details name the cause and the size', () => {
  const load = { skill: 'tdd', at: NOW, isFailed: false, chars: 16_800 }
  expect(skillDetail({ ...load, trigger: 'claude' })).toBe('loaded by Claude · ~4k tokens')
  expect(skillDetail({ ...load, trigger: 'typed' })).toBe('typed as a command · ~4k tokens')
  expect(skillDetail({ ...load, trigger: 'preload', agent: 'a subagent' })).toBe('preloaded into a subagent · ~4k tokens')
})

for (const surface of SURFACES) {
  test(`a Skill call draws a card and other tools keep their row on ${surface}`, async ($, on) => {
    stubs(on)
    const skill = await $.ui.mount({ ...row({}), surface })
    expect(await skill.find({ type: 'Text', text: '◆ SKILL' })).toBeDefined()
    expect(await skill.find({ type: 'Text', text: 'tdd' })).toBeDefined()
    expect(await skill.find({ type: 'Text', text: 'original row' })).toBeUndefined()
    const failed = await $.ui.mount({ ...row({ isErrored: true }), surface })
    expect(await failed.find({ type: 'Text', text: 'original row' })).toBeDefined()
    const bash = await $.ui.mount({ ...row({ tool: 'Bash', input: { command: 'ls' } }), surface })
    expect(await bash.find({ type: 'Text', text: '◆ SKILL' })).toBeUndefined()
    expect(await bash.find({ type: 'Text', text: 'original row' })).toBeDefined()
  })

  test(`a folded group names the skills in it on ${surface}`, async ($, on) => {
    stubs(on)
    const call = { isRunning: false, isErrored: false, isInterrupted: false }
    const props = {
      calls: [
        { ...call, tool: 'Read', input: { file_path: 'a' } },
        { ...call, tool: 'Skill', input: { skill: 'tdd' } },
      ],
      isActive: false,
      isExpanded: false,
      isOnlyCalls: true,
    }
    const group = await $.ui.mount({ plugin: 'meyden-usage', component: 'ToolGroup', surface, props } as never)
    expect(await group.find({ type: 'Text', text: 'original row' })).toBeDefined()
    expect(await group.find({ type: 'Text', text: 'tdd' })).toBeDefined()
  })
}

test('a skill Claude loads is listed with its size and logs no line', async ($, on) => {
  const logged = stubs(on)
  on('tool.call', () => ({ result: { success: true, commandName: 'tdd' } }))
  await $.tool.call({ tool: 'Skill', skill: 'tdd' })
  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await pane.find({ type: 'Text', text: '14:03' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: 'loaded by Claude' })).toBeDefined()
  expect(logged).toEqual([])
})

test('an unknown skill is listed as not loaded', async ($, on) => {
  stubs(on)
  on('tool.call', () => ({ result: 'Error: Unknown skill: nope', isError: true }) as never)
  await $.tool.call({ tool: 'Skill', skill: 'nope' })
  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await pane.find({ type: 'Text', text: 'not loaded, asked for by Claude' })).toBeDefined()
})

test('a typed skill is told apart from a preloaded one', async ($, on) => {
  const logged = stubs(on, [EXPLORER])
  await $.command.run({ command: 'tdd', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } })
  await $.skill.prompt(expand('tdd'))
  await $.skill.prompt(expand('research'))
  const pane = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await pane.find({ type: 'Text', text: 'typed as a command · ~1k tokens' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: 'preloaded into explorer "find auth" · ~1k tokens' })).toBeDefined()
  expect(logged).toEqual(['◆ Skill research · preloaded into explorer "find auth" · ~1k tokens'])
})

test('with several subagents running a preload names none', async ($, on) => {
  const logged = stubs(on, [EXPLORER, { ...EXPLORER, id: 'a2', type: 'qa' }])
  await $.skill.prompt(expand('research'))
  expect(logged).toEqual(['◆ Skill research · preloaded into a subagent · ~1k tokens'])
})

test('show_skills off keeps the rows and the transcript as they were', { options: { show_skills: false } }, async ($, on) => {
  const logged = stubs(on, [EXPLORER])
  await $.skill.prompt(expand('research'))
  const skill = await $.ui.mount({ ...row({}), surface: 'terminal' })
  expect(await skill.find({ type: 'Text', text: 'original row' })).toBeDefined()
  expect(await skill.find({ type: 'Text', text: '◆ SKILL' })).toBeUndefined()
  expect(logged).toEqual([])
  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await pane.find({ type: 'Text', text: 'research' })).toBeDefined()
})
