import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import { expandArgv, fixPrompt, parseChecks, summary } from '../hooks/checks'
import { adrRows, epicOfBranch, issueContext, issueRows, mentionedIssues, pathOfRemote, trackerOfDoc } from '../hooks/issues'

// The kit runs timers, its types do not declare them
declare const setTimeout: (run: (value?: unknown) => void, ms: number) => unknown

type On = Parameters<TestBody>[1]
type Run = { exitCode: number; stdout: string; stderr: string; isStdoutTruncated: boolean; isStderrTruncated: boolean }

const PROPS = {
  hasSurvey: false,
  isCollapsed: false,
  isWorking: false,
  maxRows: 10,
  bodyColumns: 120,
  scroll: { offset: 0, bodyRows: 10 },
  view: {},
}
const BAND = { plugin: 'meyden-devflow', component: 'AbovePrompt', props: PROPS } as const
// The mod reads the epic branch and git directory to find an implement ledger
const GIT_HEAD = 'git rev-parse --path-format=absolute --git-common-dir --abbrev-ref HEAD'
const result = (exitCode: number, stdout: string): Run => ({ exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false })
const ok = (stdout: unknown = ''): Run => result(0, typeof stdout === 'string' ? stdout : JSON.stringify(stdout))

// Answers $.process.run from a table keyed by the joined argv; an unlisted command fails the test
const processes = (on: On, table: Record<string, Run | ((argv: readonly string[]) => Run)>, ran: string[] = []) => {
  on('process.run', ($, e) => {
    const key = e.argv.join(' ')
    ran.push(key)
    const answer = table[key]
    expect(answer).toBeDefined()
    return { value: typeof answer === 'function' ? answer(e.argv) : (answer ?? ok()) }
  })
  return ran
}

const ORIGIN = { 'git remote get-url origin': ok('git@github.com:acme/shop.git\n') }

// Answers the GitHub connector's tools from a table keyed by tool and arguments; an unlisted call fails the test
const connector = (on: On, table: Record<string, unknown>, called: string[] = []) => {
  on('tool.list', () => ({ value: [{ name: 'Bash', description: '', mcp: false }, { name: 'mcp__claude_ai_GitHub__pull_request_read', description: '', mcp: true }] }))
  on('mcp.call', ($, e) => {
    expect(e.server).toBe('claude_ai_GitHub')
    const { owner, repo, ...args } = e.args as Record<string, unknown>
    expect([owner, repo]).toEqual(['acme', 'shop'])
    const key = `${e.tool} ${JSON.stringify(args)}`
    called.push(key)
    expect(Object.keys(table)).toContain(key)
    return { value: { content: [{ type: 'text', text: JSON.stringify(table[key]) }], isError: false } }
  })
  return called
}

test('issue rows, ADR rows and mentions', () => {
  const issues = [
    { number: 7, title: 'Fix login', labels: ['bug'], epic: null },
    { number: 41, title: 'Order model', labels: [], epic: 40 },
    { number: 12, title: 'Order export', labels: ['Status: Todo'], epic: null },
  ]
  expect(issueRows(issues, '#', 40).map(row => row.text)).toEqual(['#41', '#12', '#7'])
  expect(issueRows(issues, '#ord', null).map(row => row.label)).toEqual(['#41 Order model', '#12 Order export'])
  expect(issueRows(issues, '#1', null)[0]).toEqual({ text: '#12', label: '#12 Order export', description: 'Status: Todo' })
  expect(adrRows(['0001-use-redis.md', '0002-drop-cache.md', 'README.txt'], 'adr/red', 'docs/adr')).toEqual([
    { text: '@docs/adr/0001-use-redis.md', label: '0001-use-redis', description: 'ADR' },
  ])
  expect(mentionedIssues('see #12 and (#7), not abc#5, again #12')).toEqual([12, 7])
  expect(epicOfBranch('epic/40-orders')).toBe(40)
  expect(epicOfBranch('main')).toBe(null)
  for (const url of ['https://github.com/acme/shop.git\n', 'git@github.com:acme/shop.git', 'ssh://git@github.com/acme/shop', 'work:acme/shop.git']) {
    expect(pathOfRemote(url)).toBe('acme/shop')
  }
  for (const url of ['https://git.acme.org/acme/web/shop.git', 'git@git.acme.org:acme/web/shop.git', 'ssh://git@git.acme.org:2222/acme/web/shop.git']) {
    expect(pathOfRemote(url)).toBe('acme/web/shop')
  }
  expect(pathOfRemote('')).toBe(null)
  expect(trackerOfDoc('# Issue tracker: GitLab\n\ntext')).toBe('gitlab')
  expect(trackerOfDoc('# Issue tracker: GitHub\n\nnot GitLab')).toBe('github')
  expect(trackerOfDoc('')).toBe('github')
  expect(issueContext({ number: 12, title: 'Export', state: 'OPEN', body: 'Body', labels: [] }, [{ number: 7, title: 'Login', state: 'open' }])).toBe(
    'Issue #12: Export (OPEN)\nBlocked by: #7 Login (open)\n\nBody',
  )
})

test('checks.json, file expansion and the fix prompt', () => {
  const checks = parseChecks('{"checks":[{"name":"types","run":["tsc"]},{"name":"tests","run":["vitest","related","{files}"]}]}')
  expect(checks.map(check => check.name)).toEqual(['types', 'tests'])
  expect(() => parseChecks('{"checks":[{"name":"x","run":[]}]}')).toThrow()
  expect(expandArgv(['vitest', 'related', '{files}'], ['a.ts', 'b.ts'])).toEqual(['vitest', 'related', 'a.ts', 'b.ts'])
  expect(expandArgv(['vitest', 'related', '{files}'], [])).toBe(null)
  const red = { ok: false, files: [], runs: [{ name: 'types', ok: true, output: '' }, { name: 'tests', ok: false, output: 'expected 2, got 3' }] }
  expect(summary(red)).toBe('✗ red: tests')
  expect(fixPrompt(red)).toContain('### tests\n```\nexpected 2, got 3\n```')
})

const startSession = (on: On) => {
  on('session.start', () => ({ cwd: '/work/repo' }))
  on('fs.list', () => ({ value: [] }))
}

const GITLAB_ORIGIN = { 'git remote get-url origin': ok('git@git.acme.org:acme/web/shop.git\n') }

// A repository whose tracker doc names GitLab, in an account that has both connectors
const gitlab = (on: On, table: Record<string, unknown>) => {
  on('fs.exists', ($, e) => ({ value: e.path.endsWith('issue-tracker.md') }))
  on('fs.read', () => ({ value: '# Issue tracker: GitLab\n' }))
  on('tool.list', () => ({ value: ['mcp__github__pull_request_read', 'mcp__Acme_MCP__accept_merge_request'].map(name => ({ name, description: '', mcp: true })) }))
  on('mcp.call', ($, e) => {
    expect(e.server).toBe('Acme_MCP')
    const { project_id, ...args } = e.args as Record<string, unknown>
    expect(project_id).toBe('acme/web/shop')
    const key = `${e.tool} ${JSON.stringify(args)}`
    expect(Object.keys(table)).toContain(key)
    return { value: { content: [{ type: 'text', text: JSON.stringify(table[key]) }], isError: false } }
  })
}

test('a prompt naming an issue carries it as context once per session', async ($, on) => {
  processes(on, ORIGIN)
  on('fs.exists', () => ({ value: false }))
  const called = connector(on, {
    'issue_read {"method":"get","issue_number":12}': { issue: { number: 12, title: 'Export', state: 'open', body: 'Export orders as CSV.', labels: ['bug'] } },
    'issue_dependency_read {"method":"get_blocked_by","issue_number":12}': { issues: [{ number: 7, title: 'Login', state: 'CLOSED' }] },
  })
  on('prompt.submit', ($, e) => ({ text: e.text, context: e.context }))
  const first = await $.prompt.submit({ text: 'work on #12', wait: false, origin: { kind: 'composer' } })
  expect(first).toMatchObject({ context: ['Issue #12: Export (open)\nLabels: bug\nBlocked by: #7 Login (CLOSED)\n\nExport orders as CSV.'] })
  const second = await $.prompt.submit({ text: 'and #12 again', wait: false, origin: { kind: 'composer' } })
  expect((second as { context?: unknown }).context).toBeUndefined()
  expect(called.length).toBe(2)
})

test('# completes open issues loaded at session start', async ($, on) => {
  mock.clock(on, { now: 1_000 })
  mock.env(on, { TMPDIR: '/tmp' })
  mock.store(on, {})
  startSession(on)
  processes(on, {
    ...ORIGIN,
    'git branch --show-current': ok('epic/40-orders\n'),
    [GIT_HEAD]: ok('/work/repo/.git\nepic/40-orders\n'),
  })
  const list = '"state":"OPEN","perPage":100,"fields":["number","title","labels"]'
  connector(on, {
    [`list_issues {${list}}`]: { issues: [{ number: 41, title: 'Order model', labels: [] }], pageInfo: { hasNextPage: true, endCursor: 'c1' } },
    [`list_issues {${list},"after":"c1"}`]: { issues: [{ number: 7, title: 'Login', labels: ['bug'] }], pageInfo: { hasNextPage: false, endCursor: 'c2' } },
    'issue_read {"method":"get_sub_issues","issue_number":40,"perPage":100}': { sub_issues: [{ number: 41, title: 'Order model', state: 'open' }] },
  })
  on('fs.exists', () => ({ value: false }))
  on('ui.status', () => ({ value: undefined }))
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work/repo' })
  // session.start loads the issues without waiting for them
  await new Promise(resolve => setTimeout(resolve, 0))
  // The kit raises prompt.autocomplete though the engine's own $ has no such call
  const rows = await ($.prompt as unknown as { autocomplete: (e: object) => Promise<{ suggestions: { label?: string; description?: string }[] }> }).autocomplete({ text: 'see #', cursor: 5, token: '#', start: 4 })
  expect(rows.suggestions.map(row => row.label)).toEqual(['#41 Order model', '#7 Login'])
  expect(rows.suggestions[0]?.description).toBe('epic #40')
})

test('on GitLab a prompt naming an issue carries it as context', async ($, on) => {
  processes(on, GITLAB_ORIGIN)
  gitlab(on, {
    'get_work_item {"work_item_iid":12}': {
      iid: '12', title: 'Export', state: 'OPEN', description: 'Blocked by #7', features: { labels: { labels: { nodes: [{ id: 'gid://gitlab/ProjectLabel/1', title: 'Doing' }] } } },
    },
  })
  on('prompt.submit', ($, e) => ({ text: e.text, context: e.context }))
  const sent = await $.prompt.submit({ text: 'work on #12', wait: false, origin: { kind: 'composer' } })
  expect(sent).toMatchObject({ context: ['Issue #12: Export (OPEN)\nLabels: Doing\n\nBlocked by #7'] })
})

test('on GitLab # completes open issues and tasks', async ($, on) => {
  mock.clock(on, { now: 1_000 })
  mock.env(on, { TMPDIR: '/tmp' })
  mock.store(on, {})
  startSession(on)
  processes(on, {
    ...GITLAB_ORIGIN,
    'git branch --show-current': ok('epic/40-orders\n'),
    [GIT_HEAD]: ok('/work/repo/.git\nepic/40-orders\n'),
  })
  const list = '"state":"opened","types":["ISSUE","TASK"],"first":100'
  const model = { iid: '41', title: 'Order model', state: 'OPEN' }
  gitlab(on, {
    [`list_work_items {${list}}`]: { work_items: [model], pageInfo: { hasNextPage: true, endCursor: 'c1' } },
    [`list_work_items {${list},"after":"c1"}`]: { work_items: [{ iid: '57', title: 'Login', state: 'OPEN' }], pageInfo: { hasNextPage: false, endCursor: 'c2' } },
    [`list_work_items {${list},"parent_iid":40}`]: { work_items: [model], pageInfo: { hasNextPage: false, endCursor: 'c1' } },
  })
  on('ui.status', () => ({ value: undefined }))
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work/repo' })
  await new Promise(resolve => setTimeout(resolve, 0))
  const rows = await ($.prompt as unknown as { autocomplete: (e: object) => Promise<{ suggestions: { label?: string; description?: string }[] }> }).autocomplete({ text: 'see #', cursor: 5, token: '#', start: 4 })
  expect(rows.suggestions.map(row => row.label)).toEqual(['#41 Order model', '#57 Login'])
  expect(rows.suggestions[0]?.description).toBe('epic #40')
})

test('red checks after an edit offer a fix round in the band', async ($, on) => {
  on('fs.exists', ($, e) => ({ value: e.path.endsWith('checks.json') }))
  on('fs.read', () => ({ value: '{"checks":[{"name":"tests","run":["npm","test","--","{files}"]}]}' }))
  processes(on, { 'npm test -- /work/repo/src/a.ts': result(1, 'expected 2, got 3'), [GIT_HEAD]: ok('/work/repo/.git\nmain\n') })
  on('tool.call', () => ({ result: 'ok' }))
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.status', () => ({ value: undefined }))
  const logs: string[] = []
  on('ui.log', ($, e) => {
    logs.push(e.text)
    return { value: undefined }
  })
  const sent: string[] = []
  on('prompt.submit', ($, e) => {
    sent.push(e.text)
    return { text: e.text }
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['drawn by Claude Code'] }))
  await $.turn.start({ turnId: 't1', text: 'change a' })
  await $.tool.call({ tool: 'Edit', file_path: '/work/repo/src/a.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete({ turnId: 't1', answer: 'Changed a.', durationMs: 1, isAborted: false, reason: 'answer' })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: '✗ red: tests' })).toBeDefined()
  expect(logs).toEqual(['✗ red: tests'])
  await ui.press({ key: 'fix-send' })
  expect(sent.length).toBe(1)
  expect(sent[0]).toContain('expected 2, got 3')
  expect(await ui.find({ key: 'fix-send' })).toBeUndefined()
})

test('yields the band to a survey', async ($, on) => {
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['survey'] }))
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...PROPS, hasSurvey: true } })
  expect(await ui.find({ type: 'Text', text: 'survey' })).toBeDefined()
})
