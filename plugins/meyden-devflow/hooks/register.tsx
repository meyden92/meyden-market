import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'
import type { CheckResult, Offer, Question } from '../types'
import { CHECKS_PATH, fixPrompt, readChecks, runChecks, summary } from './checks'
import { formatAge, handoffHeader, handoffName, handoffPrompt, joinPath, newestHandoff, redact, repoName } from './handoff'
import { answerText, parseQuestion, typedAnswer } from './interview'
import { CACHE_MS, adrRows, contextFor, epicOfBranch, issueRows, loadIssues } from './issues'
import { ledgerPath, ledgerStatus, summarizeLedger } from './ledger'
import type { IssueRow } from '../types'

// The band's handoff offer, open interview question and red checks are set with lasts: 'transcript',
// so they come back on resume and fork
const OFFER_REF = { plugin: 'meyden-devflow', key: 'offer' } as const
const offer = atom(OFFER_REF, null as Offer | null)
const QUESTION_REF = { plugin: 'meyden-devflow', key: 'question' } as const
const question = atom(QUESTION_REF, null as Question | null)
const CHECKS_REF = { plugin: 'meyden-devflow', key: 'checks' } as const
const checks = atom(CHECKS_REF, null as CheckResult | null)
const isChecking = atom({ plugin: 'meyden-devflow', key: 'isChecking' } as const, false)

const EDIT_TOOLS = ['Edit', 'Write', 'NotebookEdit'] as const
const ADR_DIR = 'docs/adr'

const failed = (error: unknown) => (error instanceof Error ? error.message : String(error))

// Lost on reload, which costs a refetch or one more attached issue at most
let issues: IssueRow[] = []
let issuesAt = 0
let isLoadingIssues = false
const attached = new Set<number>()
const edited = new Set<string>()

async function tempDir($: EngineInterface) {
  return (await $.env.get('TMPDIR')) ?? (await $.env.get('TEMP')) ?? '/tmp'
}

// $.store 'handled': repo -> the name of the last handoff read or dismissed there
async function handledNames($: EngineInterface) {
  return ((await $.store.get('handled')) ?? {}) as Record<string, string>
}

async function findOffer($: EngineInterface, cwd: string) {
  const dir = await tempDir($)
  const repo = repoName(cwd)
  const found = newestHandoff(await $.fs.list(dir), dir, repo, await $.clock.now(), (await handledNames($))[repo])
  await $.state.set(OFFER_REF, found, { lasts: 'transcript' })
}

async function settleOffer($: EngineInterface, isRead: boolean) {
  const current = await read($, offer)
  if (current === null) return
  await $.store.set('handled', { ...(await handledNames($)), [current.repo]: current.name })
  await $.state.set(OFFER_REF, null, { lasts: 'transcript' })
  if (isRead) await $.prompt.submit({ text: `Read ${current.path} and continue the work it hands off.`, asUser: true })
}

async function writeHandoff($: EngineInterface, focus: string) {
  const reply = await $.model.fork({ prompt: handoffPrompt(focus) })
  if (!reply.isAnswered) return `No handoff before compaction: ${String(reply.reason)}`
  const now = await $.clock.now()
  const path = joinPath(await tempDir($), handoffName(repoName(await $.session.cwd()), now))
  await $.fs.write(path, handoffHeader(now) + redact(reply.text).text)
  return `Handoff written before compaction: ${path}`
}

async function answerQuestion($: EngineInterface, n: number) {
  const current = await read($, question)
  if (current === null) return
  await $.state.set(QUESTION_REF, null, { lasts: 'transcript' })
  await $.prompt.submit({ text: answerText(current, n), asUser: true })
}

async function refreshIssues($: EngineInterface) {
  if (isLoadingIssues) return
  isLoadingIssues = true
  try {
    issues = await loadIssues($)
    issuesAt = await $.clock.now()
  } catch (error) {
    $.ui.log(`meyden-devflow: issue list not loaded: ${failed(error)}`, { to: 'debug' })
  } finally {
    isLoadingIssues = false
  }
}

async function adrFiles($: EngineInterface) {
  if (!(await $.fs.exists(ADR_DIR))) return []
  return (await $.fs.list(ADR_DIR)).filter(entry => entry.kind === 'file').map(entry => entry.name)
}

// After a main-conversation turn that edited files
async function checkEdits($: EngineInterface, files: readonly string[]) {
  const configured = await readChecks($).catch((error: unknown) => {
    $.ui.log(`meyden-devflow: ${failed(error)}`)
    return null
  })
  if (configured === null || (await read($, isChecking))) return
  await update($, isChecking, () => true)
  $.ui.status('Checks running…')
  try {
    const result = await runChecks($, configured, files)
    $.ui.log(summary(result))
    await $.state.set(CHECKS_REF, result.ok ? null : result, { lasts: 'transcript' })
  } finally {
    await update($, isChecking, () => false)
    await showLedger($)
  }
}

// The status line shows the progress of an implement run on this epic branch, read from its ledger
async function showLedger($: EngineInterface) {
  try {
    if (await read($, isChecking)) return
    const run = await $.process.run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir', '--abbrev-ref', 'HEAD'])
    const [commonDir, branch] = run.stdout.trim().split('\n')
    const epic = epicOfBranch(branch ?? '')
    const path = run.exitCode === 0 && commonDir !== undefined && epic !== null ? ledgerPath(commonDir, epic) : null
    const ledger = path !== null && (await $.fs.exists(path)) ? summarizeLedger(await $.fs.read(path)) : null
    $.ui.status(ledger === null ? undefined : ledgerStatus(ledger))
  } catch (error) {
    $.ui.log(`meyden-devflow: ledger not read: ${failed(error)}`, { to: 'debug' })
  }
}

async function pressFix($: EngineInterface, choice: 'send' | 'fill' | 'show' | 'ignore') {
  const result = await read($, checks)
  if (result === null) return
  if (choice === 'show') {
    await $.ui.open({ id: 'checks', title: 'Checks' })
    return
  }
  await $.state.set(CHECKS_REF, null, { lasts: 'transcript' })
  if (choice === 'send') await $.prompt.submit({ text: fixPrompt(result), asUser: true })
  if (choice === 'fill') await $.prompt.fill({ text: fixPrompt(result) })
}

async function closeChecksPane($: EngineInterface) {
  await $.ui.close({ id: 'checks' })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await findOffer($, e.cwd)
    if (e.isInteractive) {
      void refreshIssues($)
      void showLedger($)
    }
    return next(e)
  })

  // /clear, /resume, /branch and /rewind reset $.state without firing session.start.
  // A refused load keeps the state, so refreshing after it changes nothing
  on('session.load', async ($, e, next) => {
    const result = await next(e)
    await findOffer($, await $.session.cwd())
    void showLedger($)
    return result
  })

  on('session.compact', async ($, e, next) => {
    if (e.agentId === undefined && (e.trigger === 'manual' || e.trigger === 'auto')) {
      $.ui.log(await writeHandoff($, e.instructions ?? '').catch(error => `No handoff before compaction: ${failed(error)}`))
    }
    return next(e)
  })

  on('tool.call', { tool: EDIT_TOOLS }, async ($, e, next) => {
    const path = (e as { file_path?: unknown; notebook_path?: unknown }).file_path ?? (e as { notebook_path?: unknown }).notebook_path
    if (e.agentId === undefined && typeof path === 'string') edited.add(path)
    return next(e)
  })

  // An implement run writes its ledger from the main conversation, through Bash, Edit or Write
  on('tool.call', { tool: ['Bash', 'Edit', 'Write'] }, async ($, e, next) => {
    const result = await next(e)
    const target = (e as { command?: unknown; file_path?: unknown }).command ?? (e as { file_path?: unknown }).file_path
    if (e.agentId === undefined && typeof target === 'string' && target.includes('ledger.md')) void showLedger($)
    return result
  })

  // A new main turn retires the question and starts a fresh set of edited files
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await $.state.set(QUESTION_REF, null, { lasts: 'transcript' })
      edited.clear()
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined || e.isAborted) return next(e)
    await $.state.set(QUESTION_REF, parseQuestion(e.answer), { lasts: 'transcript' })
    if (edited.size > 0) void checkEdits($, [...edited])
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command !== undefined || e.isMeta || (e.origin.kind !== 'composer' && e.origin.kind !== 'bridge')) return next(e)
    // A digit typed as the answer, alone or followed by a remark, is sent as the full choice
    const asked = await read($, question)
    const answered = asked === null ? null : typedAnswer(asked, e.text)
    if (answered !== null) await $.state.set(QUESTION_REF, null, { lasts: 'transcript' })
    const text = answered ?? e.text
    // Each issue a prompt names reaches Claude once per session, with its blockers
    const blocks = await contextFor($, text, attached).catch((error: unknown) => {
      $.ui.log(`meyden-devflow: issue context not attached: ${failed(error)}`, { to: 'debug' })
      return []
    })
    return next({ ...e, text, context: blocks.length === 0 ? e.context : [...(e.context ?? []), ...blocks] })
  })

  on('prompt.autocomplete', { token: /^#[^#\s]*$/ }, async ($, e, next) => {
    if ((await $.clock.now()) - issuesAt > CACHE_MS) void refreshIssues($)
    const rows = issueRows(issues, e.token, issues.find(issue => issue.epic !== null)?.epic ?? null)
    return { suggestions: [...(await next(e)).suggestions, ...rows] }
  })

  on('prompt.autocomplete', { token: /^@?(?:docs\/)?adr\//i }, async ($, e, next) => {
    return { suggestions: [...(await next(e)).suggestions, ...adrRows(await adrFiles($), e.token, ADR_DIR)] }
  })

  // The band: an open interview question first, then red checks, the handoff offer
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Text, Button } = $.ui.resolve(e)
    const asked = await read($, question)
    if (asked !== null && !e.props.isWorking) {
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" columnGap={1}>
            <Box flexShrink={1} minWidth={0}>
              <Text weight="semibold" wrap="truncate-end">{`❓ ${asked.title}`}</Text>
            </Box>
            {asked.open === null ? null : <Text dimColor>{`· ${asked.open} open`}</Text>}
          </Box>
          {asked.choices.map((choice, i) => (
            <Button
              key={`choice-${i + 1}`}
              label={`${choice}${asked.recommended === i + 1 ? '  ★ recommended' : ''}`}
              hotkey={String(i + 1)}
              plain
              onPress={() => answerQuestion($, i + 1)}
            />
          ))}
          <Text dimColor>Digit answers · digit and text adds a remark · or answer in your own words</Text>
          {await next(e)}
        </Box>
      )
    }

    const red = await read($, checks)
    if (red !== null && !e.props.isWorking) {
      return (
        <Box flexDirection="column">
          <Text wrap="truncate-end">{summary(red)}</Text>
          <Box flexDirection="row" columnGap={2} flexWrap="wrap">
            <Button key="fix-send" label="Fix round" hotkey="1" plain onPress={() => pressFix($, 'send')} />
            <Button key="fix-fill" label="Edit fix prompt" hotkey="2" plain onPress={() => pressFix($, 'fill')} />
            <Button key="fix-show" label="Show output" hotkey="3" plain onPress={() => pressFix($, 'show')} />
            <Button key="fix-ignore" label="Ignore" hotkey="4" plain onPress={() => pressFix($, 'ignore')} />
          </Box>
          {await next(e)}
        </Box>
      )
    }

    const current = await read($, offer)
    if (current === null) return next(e)
    const age = formatAge((await $.clock.now()) - current.writtenAt)
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" columnGap={2}>
          <Box flexShrink={1} minWidth={0}>
            <Text wrap="truncate-end">{`Handoff from ${age} ago: ${current.name}`}</Text>
          </Box>
          <Button key="read" label="Read" hotkey="1" plain onPress={() => settleOffer($, true)} />
          <Button key="dismiss" label="Dismiss" hotkey="2" plain onPress={() => settleOffer($, false)} />
        </Box>
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: 'checks' }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const result = await read($, checks)
    if (result === null) return <Button key="checks-close" label="Close" onPress={() => closeChecksPane($)} />
    return (
      <Box flexDirection="column" rowGap={1}>
        <Text weight="semibold">{summary(result)}</Text>
        {result.runs.map(check => (
          <Text key={`run-${check.name}`} wrap="wrap" dimColor={check.ok}>{`${check.ok ? '✓' : '✗'} ${check.name}${check.ok ? '' : `\n${check.output}`}`}</Text>
        ))}
        <Text dimColor>{`Checks come from ${CHECKS_PATH}.`}</Text>
      </Box>
    )
  })
}
