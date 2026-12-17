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
  let current: LedgerSummary['current'] = null
  let rulings = 0
  let end: LedgerSummary['end'] = null
  for (const line of lines.slice(1)) {
    if (line.startsWith('Tickets:')) for (const match of line.matchAll(/#(\d+)/g)) tickets.add(Number(match[1]))
    const event = /^Ticket #(\d+): (start|fix round (\d+)\/5|complete|blocked)\b/.exec(line)
    if (event !== null) {
      const ticket = Number(event[1])
      if (event[2] === 'start') current = { ticket, round: 0 }
      else if (event[3] !== undefined) current = { ticket, round: Number(event[3]) }
      else {
        const finished = event[2] === 'complete' ? complete : blocked
        finished.add(ticket)
        if (current?.ticket === ticket) current = null
      }
    }
    if (line.includes('Ruling:')) rulings += 1
    const closing = /^(Finished|Stopped): (.+)$/.exec(line)
    if (closing?.[2] !== undefined) end = { isFinished: closing[1] === 'Finished', text: closing[2] }
  }
  return { epic: Number(head[1]), total: tickets.size, done: complete.size, blocked: blocked.size, current, rulings, end }
}

// The line under the prompt: Epic #40 · 3/7 tickets · #14 fix round 2/5 · 2 rulings
export const ledgerStatus = (summary: LedgerSummary) => {
  const parts = [`Epic #${summary.epic}`, `${summary.done}/${summary.total} tickets`]
  if (summary.blocked > 0) parts.push(`${summary.blocked} blocked`)
  if (summary.end !== null) parts.push(summary.end.isFinished ? summary.end.text : `stopped: ${summary.end.text}`)
  else if (summary.current !== null) parts.push(summary.current.round === 0 ? `#${summary.current.ticket} building` : `#${summary.current.ticket} fix round ${summary.current.round}/5`)
  if (summary.rulings > 0) parts.push(`${summary.rulings} ruling${summary.rulings === 1 ? '' : 's'}`)
  return parts.join(' · ')
}
