import type { Register } from 'claude-code'
import { reasonToDenyCommand, reasonToDenyCall } from './guard'

export const register: Register = on => {
  on('tool.call', { tool: ['Bash', 'PowerShell', 'Monitor'] }, async ($, e, next) => {
    const deny = reasonToDenyCommand((e as { command?: unknown }).command)
    return deny === null ? next(e) : { deny }
  }).catch(async ($, e, next) => ({
    deny: `The meyden-gitlab guard failed (${next.error.kind}), so the command was not run. Report this to the user.`,
  }))

  // The server part of the name differs per account, so the connector is recognised by its tools
  on('tool.call', { tool: /^mcp__.+__(?:save|accept)_merge_request$/ }, async ($, e, next) => {
    const deny = reasonToDenyCall(e as unknown as { tool: string } & Record<string, unknown>)
    return deny === null ? next(e) : { deny }
  }).catch(async ($, e, next) => ({
    deny: `The meyden-gitlab guard failed (${next.error.kind}), so the merge request was not changed. Report this to the user.`,
  }))
}
