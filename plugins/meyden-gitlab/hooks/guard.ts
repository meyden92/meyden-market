// GitLab's default closing pattern: in merge request text or a commit on the default branch, the issue closes on merge.
// An issue is named as #1, group/project#1 or by its URL
const CLOSING =
  /\b(?:clos(?:e[sd]?|ing)|fix(?:e[sd]|ing)?|resolv(?:e[sd]?|ing)|implement(?:s|ed|ing)?)\b:?\s+(?:issues?\s+)?(?:[\w.-]+(?:\/[\w.-]+)*)?(?:#\d+|:\/\/\S+\/-\/(?:issues|work_items)\/\d+)/i
const MR_WRITE = /\bglab\s+mr\s+(?:create|new|update|merge|accept)\b/
const MR_MERGE = /\bglab\s+mr\s+(?:merge|accept)\b/

const closing = (found: string) =>
  `This merge request text contains "${found}". GitLab closes that issue on merge, before the user has tested it. ` +
  'Write `Part of #N`, or `Bezug: #N` on a German-language project. The issue is closed after the user\'s sign-off.'

const UNPINNED = 'This merge does not name the commit it was reviewed at, so a later push would be merged unseen. Read the merge request and '

// Why a shell command must not run, or null
export const reasonToDenyCommand = (command: unknown): string | null => {
  if (typeof command !== 'string' || !MR_WRITE.test(command)) return null
  const found = CLOSING.exec(command)
  if (found !== null) return closing(found[0])
  if (MR_MERGE.test(command) && !command.includes('--sha')) return `${UNPINNED}pass its head SHA with \`--sha\`.`
  return null
}

// Why a call to one of the connector's merge request tools must not run, or null
export const reasonToDenyCall = (call: { tool: string } & Record<string, unknown>): string | null => {
  for (const field of ['title', 'description', 'commit_message', 'squash_commit_message']) {
    const text = call[field]
    const found = typeof text === 'string' ? CLOSING.exec(text) : null
    if (found !== null) return closing(found[0])
  }
  if (call.tool.endsWith('__accept_merge_request') && !call.sha) return `${UNPINNED}pass its \`diffHeadSha\` as \`sha\`.`
  return null
}
