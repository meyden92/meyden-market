import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

type Engine = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

const MR = { project_id: 'acme/web/shop' }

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

test('denies every form GitLab closes an issue on', async ($, on) => {
  const texts = [
    'Closes #12',
    'text\n\nfixing: acme/web/api#12',
    'Implements #12',
    'Implement issue #12',
    'Resolved https://git.acme.org/acme/shop/-/work_items/12',
  ]
  const denied = await outcomes($, on, [
    ...texts.map(description => ({ tool: 'mcp__db5e179a-66c5-42ab-9473-79a41222066f__save_merge_request', ...MR, description })),
    { tool: 'mcp__gitlab__save_merge_request', ...MR, title: 'Implement #12', source_branch: 'a', target_branch: 'main' },
    { tool: 'mcp__gitlab__accept_merge_request', ...MR, merge_request_iid: 3, sha: 'abc', commit_message: 'Resolved #12' },
    { tool: 'mcp__gitlab__accept_merge_request', ...MR, merge_request_iid: 3, sha: 'abc', squash_commit_message: 'Fixes #12' },
  ])
  for (const text of denied) expect(text).toContain('Part of #N')
})

test('denies a merge that names no commit', async ($, on) => {
  const denied = await outcomes($, on, [
    { tool: 'mcp__gitlab__accept_merge_request', ...MR, merge_request_iid: 3 },
    { tool: 'Bash', command: 'glab mr merge 3 --squash' },
    { tool: 'PowerShell', command: 'glab mr accept 3' },
  ])
  expect(denied[0]).toContain('diffHeadSha')
  expect(denied[1]).toContain('--sha')
  expect(denied[2]).toContain('--sha')
})

test('denies closing keywords in glab mr commands of every shell tool', async ($, on) => {
  const command = 'glab mr create --title x --description "Fixes #7"'
  const denied = await outcomes($, on, [{ tool: 'Bash', command }, { tool: 'PowerShell', command }, { tool: 'Monitor', command }])
  for (const text of denied) expect(text).toContain('Fixes #7')
})

test('lets everything else through', async ($, on) => {
  const denied = await outcomes($, on, [
    { tool: 'mcp__gitlab__save_merge_request', ...MR, title: 'Fix login', source_branch: 'a', target_branch: 'main', description: 'Part of #12' },
    { tool: 'mcp__gitlab__save_merge_request', ...MR, merge_request_iid: 3, description: 'This implements the export from #12' },
    { tool: 'mcp__gitlab__accept_merge_request', ...MR, merge_request_iid: 3, sha: 'abc' },
    { tool: 'mcp__gitlab__save_note', ...MR, work_item_iid: 1, body: 'closes #2' },
    { tool: 'Bash', command: 'git commit -m "Order export (#12)"' },
    { tool: 'Bash', command: 'glab mr merge 3 --squash --sha abc' },
  ])
  expect(denied).toEqual([null, null, null, null, null, null])
})
