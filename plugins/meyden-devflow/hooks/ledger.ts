import type { LedgerSummary } from '../types'

// Where implement keeps an epic's ledger: inside the git directory, shared by every worktree
export const ledgerPath = (commonDir: string, epic: number) => `${commonDir}/meyden-devflow/epic-${epic}/ledger.md`

// The run's progress from the ledger lines skills/implement/epic.md defines; null for any other file
export const summarizeLedger = (text: string): LedgerSummary | null => {
  const lines = text.split('\n').map(line => line.trim())
  const head = /^# Ledger: epic #(\d+)/.exec(lines[0] ?? '')
  if (head?.[1] === undefined) return null
  const tickets = new Set<number>()
  const complete = new Set<number>()
  const blocked = new Set<number>()
  const active = new Map<number, LedgerSummary['active'][number]>()
  let rulings = 0
  let end: LedgerSummary['end'] = null
  for (const line of lines.slice(1)) {
    if (line.startsWith('Tickets:')) for (const match of line.matchAll(/#(\d+)/g)) tickets.add(Number(match[1]))
    const event = /^Ticket #(\d+): (start|integrated|fix round (\d+)\/5|complete|blocked)\b/.exec(line)
    if (event !== null) {
      const ticket = Number(event[1])
      if (event[2] === 'start') active.set(ticket, { ticket, stage: 'building', round: 0 })
      else if (event[2] === 'integrated') active.set(ticket, { ticket, stage: 'review', round: 0 })
      else if (event[3] !== undefined) active.set(ticket, { ticket, stage: 'fix', round: Number(event[3]) })
      else {
        const finished = event[2] === 'complete' ? complete : blocked
        finished.add(ticket)
        active.delete(ticket)
      }
    }
    if (line.includes('Ruling:')) rulings += 1
    const closing = /^(Finished|Stopped): (.+)$/.exec(line)
    if (closing?.[2] !== undefined) end = { isFinished: closing[1] === 'Finished', text: closing[2] }
  }
  return { epic: Number(head[1]), total: tickets.size, done: complete.size, blocked: blocked.size, active: [...active.values()], rulings, end }
}

const STAGES = { building: 'building', review: 'in review' }

// The line under the prompt: Epic #40 · 3/7 tickets · #14 fix round 2/5, #15 building · 2 rulings
export const ledgerStatus = (summary: LedgerSummary) => {
  const parts = [`Epic #${summary.epic}`, `${summary.done}/${summary.total} tickets`]
  if (summary.blocked > 0) parts.push(`${summary.blocked} blocked`)
  if (summary.end !== null) parts.push(summary.end.isFinished ? summary.end.text : `stopped: ${summary.end.text}`)
  else if (summary.active.length > 0) parts.push(summary.active.map(({ ticket, stage, round }) => `#${ticket} ${stage === 'fix' ? `fix round ${round}/5` : STAGES[stage]}`).join(', '))
  if (summary.rulings > 0) parts.push(`${summary.rulings} ruling${summary.rulings === 1 ? '' : 's'}`)
  return parts.join(' · ')
}
