import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import { formatDuration, rulesLine } from '../hooks/register'

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const
const EXPLORER = { id: 'a1', type: 'Explore', description: 'find auth', status: 'completed', tokenCount: 27_992 }
const USAGE = { input_tokens: 4, output_tokens: 274, cache_read_input_tokens: 23_165, cache_creation_input_tokens: 27_864, model: 'claude-haiku-5-5' }

const agentRow = (props: object = {}) => ({
  plugin: 'meyden-usage',
  component: 'ToolUse',
  props: {
    tool_use_id: 't1',
    tool: 'Agent',
    input: { subagent_type: 'Explore', description: 'find auth', prompt: 'go' },
    isRunning: false,
    isErrored: false,
    isInterrupted: false,
    ...props,
  },
}) as const

// Answers what the hooks call; returns the transcript lines they log
const stubs = (on: On) => {
  const logged: string[] = []
  mock.clock(on, { now: 0 })
  on('agent.list', () => ({ value: [EXPLORER] as never }))
  on('ui.log', ($, e) => (logged.push(e.text), { value: undefined }))
  on('classic.InstructionsLoaded', () => ({}))
  on('prompt.attachment', ($, e) => ({ text: e.text }))
  on('agent.spawn', () => ({ model: 'claude-haiku-5-5', agentId: 'a1' }))
  on('turn.step', async function* ($, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['original row'] }))
  return logged
}

const spawn = (more: object = {}) =>
  ({
    tool_use_id: 't1',
    prompt: 'go',
    description: 'find auth',
    subagentType: 'Explore',
    provider: { plugin: 'engine', tier: 'core' },
    parentModel: 'claude-opus-5-6',
    background: true,
    fork: false,
    ...more,
  }) as never

const step = { turnId: 'r1', index: 0, model: 'claude-haiku-5-5', effort: 'low', messageCount: 1, agentId: 'a1' } as const
const end = (more: object = {}) =>
  ({ turnId: 'r1', agentId: 'a1', answer: 'found', durationMs: 72_000, isAborted: false, reason: 'answer', usage: USAGE, ...more }) as never

const drain = async (stream: unknown) => {
  for await (const _ of stream as AsyncIterable<unknown>);
}

const rules = (more: object) => ({ file_path: '/work/sub/CLAUDE.md', memory_type: 'Project', cwd: '/work', load_reason: 'session_start', ...more }) as never

test('a rules line names the file and why it was loaded', () => {
  expect(rulesLine(rules({ file_path: '/work/CLAUDE.md' }))).toBe('◆ Rules CLAUDE.md · session start')
  expect(rulesLine(rules({ file_path: '/Users/me/.claude/CLAUDE.md' }))).toBe('◆ Rules ~/.claude/CLAUDE.md · session start')
  expect(rulesLine(rules({ load_reason: 'nested_traversal', trigger_file_path: '/work/sub/a.ts' }))).toBe('◆ Rules sub/CLAUDE.md · loaded for sub/a.ts')
  expect(rulesLine(rules({ load_reason: 'path_glob_match', globs: ['**/*.ts'], trigger_file_path: '/work/a.ts' }))).toBe('◆ Rules sub/CLAUDE.md · matched **/*.ts for a.ts')
  expect(rulesLine(rules({ load_reason: 'include', parent_file_path: '/work/CLAUDE.md' }))).toBe('◆ Rules sub/CLAUDE.md · imported by CLAUDE.md')
  expect(rulesLine(rules({ load_reason: 'compact' }))).toBe('◆ Rules sub/CLAUDE.md · reloaded after compaction')
})

test('durations read in seconds, minutes and hours', () => {
  expect(formatDuration(3279)).toBe('3s')
  expect(formatDuration(72_000)).toBe('1m12s')
  expect(formatDuration(59_800)).toBe('1m0s')
  expect(formatDuration(3_720_000)).toBe('1h2m')
})

test('a loaded instruction file logs a line, naming the subagent it was loaded in', async ($, on) => {
  const logged = stubs(on)
  await $.classic.InstructionsLoaded(rules({}))
  await $.classic.InstructionsLoaded(rules({ agent_id: 'a1' }))
  expect(logged).toEqual(['◆ Rules sub/CLAUDE.md · session start', '◆ Rules sub/CLAUDE.md · session start · in Explore "find auth"'])
})

test('text from hooks and plugins logs a line, Claude Code\'s own does not', async ($, on) => {
  const logged = stubs(on)
  const text = 'x'.repeat(1200)
  await $.prompt.attachment({ type: 'hook_additional_context', text, origin: { kind: 'hook', event: 'PostToolUse' } })
  await $.prompt.attachment({ type: 'hook_additional_context', text, origin: { kind: 'plugin', event: 'prompt.submit' }, agentId: 'a1' })
  const own = await $.prompt.attachment({ type: 'todo_reminder', text, origin: { kind: 'engine' } })
  expect(own.text).toBe(text)
  expect(logged).toEqual([
    '◆ Note from a PostToolUse hook · ~300 tokens',
    '◆ Note from a prompt.submit plugin · ~300 tokens · in Explore "find auth"',
  ])
})

for (const surface of SURFACES) {
  test(`an Agent call draws a card that follows the subagent on ${surface}`, async ($, on) => {
    const logged = stubs(on)
    await $.agent.spawn(spawn())
    await drain($.turn.step(step))
    const running = await $.ui.mount({ ...agentRow(), surface })
    expect(await running.find({ type: 'Text', text: '◆ AGENT' })).toBeDefined()
    expect(await running.find({ type: 'Text', text: '· Haiku 5.5 · effort low · running' })).toBeDefined()
    expect(await running.find({ type: 'Text', text: 'original row' })).toBeDefined()
    await $.turn.complete(end())
    const done = await $.ui.mount({ ...agentRow(), surface })
    expect(await done.find({ type: 'Text', text: '· Haiku 5.5 · effort low · 28k tokens · 1m12s' })).toBeDefined()
    expect(logged).toEqual([])
  })
}

test('a resumed subagent runs again and its durations add up', async ($, on) => {
  stubs(on)
  await $.agent.spawn(spawn())
  await $.turn.complete(end())
  await $.agent.spawn(spawn({ tool_use_id: 't2', resume: { agentId: 'a1' } }))
  await drain($.turn.step(step))
  const again = await $.ui.mount({ ...agentRow(), surface: 'terminal' })
  expect(await again.find({ type: 'Text', text: 'running' })).toBeDefined()
  await $.turn.complete(end())
  const done = await $.ui.mount({ ...agentRow(), surface: 'terminal' })
  expect(await done.find({ type: 'Text', text: '2m24s' })).toBeDefined()
})

test('a subagent without a row in the main transcript logs a line when it ends', async ($, on) => {
  const logged = stubs(on)
  await $.agent.spawn(spawn({ parentAgentId: 'a0' }))
  await drain($.turn.step(step))
  await $.turn.complete(end({ reason: 'error' }))
  expect(logged).toEqual(['◆ Agent Explore "find auth" · Haiku 5.5 · effort low · 28k tokens · 1m12s · failed'])
})

const OFF = { show_rules: false, show_notes: false, show_agents: false }
test('the options switch every marker off', { options: OFF }, async ($, on) => {
  const logged = stubs(on)
  await $.classic.InstructionsLoaded(rules({}))
  await $.prompt.attachment({ type: 'hook_additional_context', text: 'x', origin: { kind: 'hook', event: 'Stop' } })
  await $.agent.spawn(spawn({ parentAgentId: 'a0' }))
  await $.turn.complete(end())
  const row = await $.ui.mount({ ...agentRow(), surface: 'terminal' })
  expect(await row.find({ type: 'Text', text: '◆ AGENT' })).toBeUndefined()
  expect(await row.find({ type: 'Text', text: 'original row' })).toBeDefined()
  expect(logged).toEqual([])
})
