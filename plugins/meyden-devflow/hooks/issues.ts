import type { EngineInterface, PromptAutocompleteSuggestion } from 'claude-code'
import type { IssueRow } from '../types'

const MAX_ROWS = 15
const MAX_CONTEXT = 8000
const MAX_ISSUES_PER_PROMPT = 5
export const CACHE_MS = 5 * 60 * 1000

type Issue = { number: number; title: string; state?: string; body?: string; labels?: string[] }
type PageInfo = { hasNextPage: boolean; endCursor: string }
type IssuePage = { issues: Issue[]; pageInfo: PageInfo }
type WorkItem = { iid: string; title: string; state: string; description?: string | null; features?: { labels?: { labels?: { nodes: { title: string }[] } } } }
type WorkItemPage = { work_items: WorkItem[]; pageInfo: PageInfo }

// At most this many pages of 100 open issues
const MAX_PAGES = 3

// The epic a branch belongs to: epic/<number>-<slug>
export const epicOfBranch = (branch: string) => {
  const match = /^epic\/(\d+)\b/.exec(branch.trim())
  return match?.[1] === undefined ? null : Number(match[1])
}

// Rows for a `#` token: the current epic's tickets first, then by number, matched on number or title
export const issueRows = (issues: readonly IssueRow[], token: string, epic: number | null): PromptAutocompleteSuggestion[] => {
  const query = token.slice(1).toLowerCase()
  return issues
    .filter(issue => query === '' || String(issue.number).startsWith(query) || issue.title.toLowerCase().includes(query))
    .sort((a, b) => Number(b.epic !== null && b.epic === epic) - Number(a.epic !== null && a.epic === epic) || b.number - a.number)
    .slice(0, MAX_ROWS)
    .map(issue => ({
      text: `#${issue.number}`,
      label: `#${issue.number} ${issue.title}`,
      description: [issue.epic === null ? '' : `epic #${issue.epic}`, ...issue.labels].filter(part => part !== '').join(' · '),
    }))
}

// Rows for an `adr/` token: the ADR files, written as @-mentions so Claude Code reads them
export const adrRows = (files: readonly string[], token: string, dir: string): PromptAutocompleteSuggestion[] => {
  const query = token.replace(/^@?(?:docs\/)?adr\/?/i, '').toLowerCase()
  return files
    .filter(name => name.endsWith('.md') && name.toLowerCase().includes(query))
    .sort()
    .slice(0, MAX_ROWS)
    .map(name => ({ text: `@${dir}/${name}`, label: name.replace(/\.md$/, ''), description: 'ADR' }))
}

// The issue numbers a prompt names, each once, in order
export const mentionedIssues = (text: string) => [...new Set([...text.matchAll(/(?:^|[\s(])#(\d+)\b/g)].map(match => Number(match[1])))]

// The context block Claude reads beside a prompt that names an issue
export const issueContext = (issue: Issue, blockedBy: readonly Issue[]) => {
  const blockers = blockedBy.map(blocker => `#${blocker.number} ${blocker.title} (${blocker.state ?? '?'})`).join(', ')
  const text = [
    `Issue #${issue.number}: ${issue.title} (${issue.state ?? '?'})`,
    issue.labels === undefined || issue.labels.length === 0 ? '' : `Labels: ${issue.labels.join(', ')}`,
    blockers === '' ? '' : `Blocked by: ${blockers}`,
    '',
    issue.body ?? '',
  ]
    .filter((line, i) => i >= 3 || line !== '')
    .join('\n')
  return text.length > MAX_CONTEXT ? `${text.slice(0, MAX_CONTEXT)}\n[cut at ${MAX_CONTEXT} characters]` : text
}

// The repository's full path from a remote URL, whether https, ssh or an ssh alias: owner/repo, or group/subgroup/project on GitLab
export const pathOfRemote = (url: string) => /^(?:[a-z+]+:\/\/[^/]+\/|[^/:]+:)([^/]+\/.+?)(?:\.git)?\/?$/.exec(url.trim())?.[1] ?? null

// The tracker docs/agents/issue-tracker.md names in its title; GitHub without that file
export const trackerOfDoc = (doc: string) => (/^# Issue tracker: GitLab\b/m.test(doc) ? 'gitlab' : 'github')

const TRACKER_DOC = 'docs/agents/issue-tracker.md'

// Opens the tracker's connector for the repository the session is in. Its server name differs per
// account, so it is found by a tool only that tracker's server has.
export async function connect($: EngineInterface) {
  const run = await $.process.run(['git', 'remote', 'get-url', 'origin'])
  const path = run.exitCode === 0 ? pathOfRemote(run.stdout) : null
  if (path === null) throw new Error('no repository at the remote origin')
  const tracker = trackerOfDoc((await $.fs.exists(TRACKER_DOC)) ? await $.fs.read(TRACKER_DOC) : '')
  const marker = tracker === 'gitlab' ? /^mcp__(.+)__accept_merge_request$/ : /^mcp__(.+)__pull_request_read$/
  const server = (await $.tool.list()).map(tool => marker.exec(tool.name)?.[1]).find(name => name !== undefined)
  if (server === undefined) throw new Error(`the ${tracker} connector is not connected`)
  const [owner, repo] = path.split('/')
  return { tracker, server, repository: tracker === 'gitlab' ? { project_id: path } : { owner, repo } }
}

type Connection = Awaited<ReturnType<typeof connect>>

// Calls one of the connector's tools on the session's repository and parses its JSON answer
export async function callTracker($: EngineInterface, { server, repository }: Connection, tool: string, args: Record<string, unknown>): Promise<unknown> {
  const { content, isError } = await $.mcp.call(server, tool, { ...repository, ...args })
  const texts = content.flatMap(block => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))
  if (isError) throw new Error(texts.join('\n') || `${tool} failed`)
  return JSON.parse(texts.at(-1) ?? '')
}

export async function currentBranch($: EngineInterface) {
  const run = await $.process.run(['git', 'branch', '--show-current'])
  return run.exitCode === 0 ? run.stdout.trim() : ''
}

// The open issues, or one epic's open tickets, from GitHub
async function openOnGitHub($: EngineInterface, connection: Connection, epic: number | null): Promise<Issue[]> {
  if (epic !== null) {
    const { sub_issues } = (await callTracker($, connection, 'issue_read', { method: 'get_sub_issues', issue_number: epic, perPage: 100 })) as { sub_issues: Issue[] }
    return sub_issues
  }
  const listed: Issue[] = []
  let after: string | undefined
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { issues, pageInfo } = (await callTracker($, connection, 'list_issues', { state: 'OPEN', perPage: 100, fields: ['number', 'title', 'labels'], ...(after === undefined ? {} : { after }) })) as IssuePage
    listed.push(...issues)
    if (!pageInfo.hasNextPage) break
    after = pageInfo.endCursor
  }
  return listed
}

// The same from GitLab, whose list carries no labels
async function openOnGitLab($: EngineInterface, connection: Connection, epic: number | null): Promise<Issue[]> {
  const listed: Issue[] = []
  let after: string | undefined
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { work_items, pageInfo } = (await callTracker($, connection, 'list_work_items', {
      state: 'opened',
      types: ['ISSUE', 'TASK'],
      first: 100,
      ...(epic === null ? {} : { parent_iid: epic }),
      ...(after === undefined ? {} : { after }),
    })) as WorkItemPage
    listed.push(...work_items.map(item => ({ number: Number(item.iid), title: item.title })))
    if (!pageInfo.hasNextPage) break
    after = pageInfo.endCursor
  }
  return listed
}

// The open issues, with the current epic's tickets marked
export async function loadIssues($: EngineInterface): Promise<IssueRow[]> {
  const connection = await connect($)
  const isGitLab = connection.tracker === 'gitlab'
  const listed = isGitLab ? await openOnGitLab($, connection, null) : await openOnGitHub($, connection, null)
  const epic = epicOfBranch(await currentBranch($))
  const children = epic === null ? [] : isGitLab ? await openOnGitLab($, connection, epic) : await openOnGitHub($, connection, epic)
  const tickets = new Set(children.map(ticket => ticket.number))
  return listed.map(issue => ({
    number: issue.number,
    title: issue.title,
    labels: issue.labels ?? [],
    epic: tickets.has(issue.number) ? epic : null,
  }))
}

// One issue's context block from GitHub, or null when it cannot be read
async function contextOnGitHub($: EngineInterface, connection: Connection, number: number) {
  const read = (await callTracker($, connection, 'issue_read', { method: 'get', issue_number: number }).catch(() => null)) as { issue: Issue } | null
  if (read === null) return null
  const blockers = (await callTracker($, connection, 'issue_dependency_read', { method: 'get_blocked_by', issue_number: number }).catch(() => ({ issues: [] }))) as { issues: Issue[] }
  return issueContext(read.issue, blockers.issues)
}

// The same from GitLab, where the body names the blockers
async function contextOnGitLab($: EngineInterface, connection: Connection, number: number) {
  const item = (await callTracker($, connection, 'get_work_item', { work_item_iid: number }).catch(() => null)) as WorkItem | null
  if (item === null) return null
  const labels = item.features?.labels?.labels?.nodes.map(label => label.title) ?? []
  return issueContext({ number, title: item.title, state: item.state, body: item.description ?? '', labels }, [])
}

// The context blocks for the issues a prompt names, skipping those already attached this session
export async function contextFor($: EngineInterface, text: string, attached: Set<number>) {
  const numbers = mentionedIssues(text).filter(n => !attached.has(n)).slice(0, MAX_ISSUES_PER_PROMPT)
  if (numbers.length === 0) return []
  const connection = await connect($)
  const blocks: string[] = []
  for (const number of numbers) {
    const block = connection.tracker === 'gitlab' ? await contextOnGitLab($, connection, number) : await contextOnGitHub($, connection, number)
    if (block === null) continue
    attached.add(number)
    blocks.push(block)
  }
  return blocks
}
