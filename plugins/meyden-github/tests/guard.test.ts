import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

const PR = { owner: 'acme', repo: 'shop' }

// Runs each call and returns the deny text, or null when the tool itself ran
const outcomes = async ($: Engine, on: On, calls: readonly Record<string, unknown>[]) => {
  let ran = 0
  on('tool.call', () => {
    ran += 1
    return { result: 'ok' }
  })
  const denied: (string | null)[] = []
  for (const call of calls) {
    const before = ran
    const result = (await $.tool.call(call as Parameters<typeof $.tool.call>[0])) as { deny?: string }
    expect(ran - before).toBe(result.deny === undefined ? 1 : 0)
    denied.push(result.deny ?? null)
  }
  return denied
}

test('denies closing keywords in the text the connector sends', async ($, on) => {
  const denied = await outcomes($, on, [
    { tool: 'mcp__claude_ai_GitHub__create_pull_request', ...PR, title: 'Export', head: 'a', base: 'main', body: 'Closes #12' },
    { tool: 'mcp__f8491385-d958-4633-91a3-792767c800bd__update_pull_request', ...PR, pullNumber: 3, body: 'text\n\nfixes: acme/api#12' },
    { tool: 'mcp__github__merge_pull_request', ...PR, pullNumber: 3, expectedHeadSha: 'abc', commit_message: 'Resolved #12' },
  ])
  for (const text of denied) expect(text).toContain('Part of #N')
})

test('denies a merge that names no commit', async ($, on) => {
  const denied = await outcomes($, on, [
    { tool: 'mcp__github__merge_pull_request', ...PR, pullNumber: 3 },
    { tool: 'Bash', command: 'gh pr merge 3 --squash' },
    { tool: 'PowerShell', command: 'gh pr merge 3 --squash' },
  ])
  expect(denied[0]).toContain('expectedHeadSha')
  expect(denied[1]).toContain('--match-head-commit')
  expect(denied[2]).toContain('--match-head-commit')
})

test('denies closing keywords in gh pr commands of every shell tool', async ($, on) => {
  const command = 'gh pr create --title x --body "Fixes #7"'
  const denied = await outcomes($, on, [{ tool: 'Bash', command }, { tool: 'PowerShell', command }, { tool: 'Monitor', command }])
  for (const text of denied) expect(text).toContain('Fixes #7')
})

test('lets everything else through', async ($, on) => {
  const denied = await outcomes($, on, [
    { tool: 'mcp__github__create_pull_request', ...PR, title: 'Fix login', head: 'a', base: 'main', body: 'Part of #12' },
    { tool: 'mcp__github__update_pull_request', ...PR, pullNumber: 3, draft: false },
    { tool: 'mcp__github__merge_pull_request', ...PR, pullNumber: 3, expectedHeadSha: 'abc' },
    { tool: 'mcp__github__add_issue_comment', ...PR, issue_number: 1, body: 'closes #2' },
    { tool: 'Bash', command: 'git commit -m "Order export (#12)"' },
    { tool: 'Bash', command: 'gh pr merge 3 --squash --match-head-commit abc' },
  ])
  expect(denied).toEqual([null, null, null, null, null, null])
})
