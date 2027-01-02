// GitHub acts on these in a pull request body and in a merge commit message: the issue closes on merge
const CLOSING = /\b(?:clos(?:e|es|ed)|fix(?:es|ed)?|resolv(?:e|es|ed))\b[\s:]*(?:[\w.-]+\/[\w.-]+)?#\d+/i
const PR_WRITE = /\bgh\s+pr\s+(?:create|edit|merge)\b/
const PR_MERGE = /\bgh\s+pr\s+merge\b/

const closing = (found: string) =>
  `This pull request text contains "${found}". GitHub closes that issue on merge, before the user has tested it. ` +
  'Write `Part of #N`, or `Bezug: #N` on a German-language project. The issue is closed after the user\'s sign-off.'

const UNPINNED = 'This merge does not name the commit it was reviewed at, so a later push would be merged unseen. Read the pull request and '

// Why a shell command must not run, or null
export const reasonToDenyCommand = (command: unknown): string | null => {
  if (typeof command !== 'string' || !PR_WRITE.test(command)) return null
  const found = CLOSING.exec(command)
  if (found !== null) return closing(found[0])
  if (PR_MERGE.test(command) && !command.includes('--match-head-commit')) return `${UNPINNED}pass its head SHA with \`--match-head-commit\`.`
  return null
}

// Why a call to one of the connector's pull request tools must not run, or null
export const reasonToDenyCall = (call: { tool: string } & Record<string, unknown>): string | null => {
  for (const field of ['title', 'body', 'commit_title', 'commit_message']) {
    const text = call[field]
    const found = typeof text === 'string' ? CLOSING.exec(text) : null
    if (found !== null) return closing(found[0])
  }
  if (call.tool.endsWith('__merge_pull_request') && !call.expectedHeadSha) return `${UNPINNED}pass its head SHA as \`expectedHeadSha\`.`
  return null
}
