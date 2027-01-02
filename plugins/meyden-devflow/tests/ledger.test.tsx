import { expect, test } from 'claude-code/testing'
import { ledgerPath, ledgerStatus, summarizeLedger } from '../hooks/ledger'

// The kit runs timers, its types do not declare them
declare const setTimeout: (run: (value?: unknown) => void, ms: number) => unknown

const LEDGER = [
  '# Ledger: epic #40',
  'Tickets: #41 #42 #43 #44',
  'Baseline: green',
  'Preflight: #41 ↔ #42: Order produced, Order consumed — ok',
  'Ruling: #43 reads "export" as CSV only — the spec names no other format — a second format is one more ticket',
  'Ticket #41: start (base abc1234, implementer sonnet)',
  'Ticket #41: complete (commits abc1234..def5678, review clean)',
  'Ticket #42: start (base def5678, implementer opus)',
  'Ticket #42: fix round 1/5 (base def5678, 1 addressed, 1 open)',
  'Ticket #42: minor: rename tmp',
  'Ticket #42: fix round 2/5 (base 1a2b3c4, 0 addressed, 1 open)',
].join('\n')

const git = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })

test('summarizes a running, a finished and a stopped ledger', () => {
  const running = summarizeLedger(LEDGER)
  expect(running).toEqual({ epic: 40, total: 4, done: 1, blocked: 0, active: [{ ticket: 42, stage: 'fix', round: 2 }], rulings: 1, end: null })
  expect(running === null ? '' : ledgerStatus(running)).toBe('Epic #40 · 1/4 tickets · #42 fix round 2/5 · 1 ruling')

  const parked = `${LEDGER}\nTicket #42: parked: retry count — Ruling: the spec fixes it at 3\nTicket #42: complete (commits def5678..0a1b2c3, 1 parked)\nTicket #43: start (base 0a1b2c3, implementer sonnet)`
  const building = summarizeLedger(parked)
  expect(building === null ? '' : ledgerStatus(building)).toBe('Epic #40 · 2/4 tickets · #43 building · 2 rulings')

  const parallel = summarizeLedger(`${LEDGER}\nTicket #43: start (base def5678, slot 1, implementer sonnet)\nTicket #44: start (base def5678, epic tree, implementer opus)\nTicket #43: integrated (0a1b2c3)`)
  expect(parallel === null ? '' : ledgerStatus(parallel)).toBe('Epic #40 · 1/4 tickets · #42 fix round 2/5, #43 in review, #44 building · 1 ruling')

  const finished = summarizeLedger(`${parked}\nTicket #43: blocked — needs the payment API key\nTicket #44: complete (commits 1..2, review clean)\nFinished: PR #57`)
  expect(finished === null ? '' : ledgerStatus(finished)).toBe('Epic #40 · 3/4 tickets · 1 blocked · PR #57 · 2 rulings')

  const stopped = summarizeLedger('# Ledger: epic #7\nTickets: #8\nStopped: the migration drops a column')
  expect(stopped === null ? '' : ledgerStatus(stopped)).toBe('Epic #7 · 0/1 tickets · stopped: the migration drops a column')

  expect(summarizeLedger('# Notes\nTicket #1: start')).toBe(null)
  expect(ledgerPath('/work/repo/.git', 40)).toBe('/work/repo/.git/meyden-devflow/epic-40/ledger.md')
})

test('a ledger write on an epic branch shows the run under the prompt', async ($, on) => {
  const statuses: unknown[] = []
  const argvs: string[] = []
  on('process.run', ($, e) => {
    argvs.push(e.argv.join(' '))
    return git('/work/repo/.git\nepic/40-orders\n')
  })
  on('fs.exists', ($, e) => ({ value: e.path === '/work/repo/.git/meyden-devflow/epic-40/ledger.md' }))
  on('fs.read', () => ({ value: LEDGER }))
  on('ui.status', ($, e) => {
    statuses.push((e as { text?: unknown }).text)
    return { value: undefined }
  })
  on('tool.call', () => ({ result: 'ok' }))

  // A command that does not touch the ledger reads nothing
  await $.tool.call({ tool: 'Bash', command: 'git status' })
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(argvs).toEqual([])

  await $.tool.call({ tool: 'Bash', command: "cat >> /work/repo/.git/meyden-devflow/epic-40/ledger.md <<'EOF'\nTicket #42: minor: rename tmp\nEOF" })
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(argvs).toEqual(['git rev-parse --path-format=absolute --git-common-dir --abbrev-ref HEAD'])
  expect(statuses).toEqual(['Epic #40 · 1/4 tickets · #42 fix round 2/5 · 1 ruling'])
})

test('a ledger write off an epic branch clears the status line', async ($, on) => {
  const statuses: unknown[] = []
  on('process.run', () => git('/work/repo/.git\nmain\n'))
  on('ui.status', ($, e) => {
    statuses.push((e as { text?: unknown }).text)
    return { value: undefined }
  })
  on('tool.call', () => ({ result: 'ok' }))
  await $.tool.call({ tool: 'Write', file_path: '/tmp/ledger.md', content: 'x' })
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(statuses).toEqual([undefined])
})
