---
name: github
description: Work with GitHub through the GitHub MCP connector - pull requests, issues, sub-issues and dependencies, Actions runs and job logs, releases, labels, milestones. Covers the issue lifecycle, pull-request conventions and the PR description template, which connector tool does what, the traps in them, and which writes need confirming first.
when_to_use: Use when the thing being asked about lives on GitHub rather than in the local working tree (a pull request, an issue or ticket, a workflow run/job/build that ran in CI, a release, labels, milestones, reviews), even when the user never says "GitHub". Typical phrasings, none of which name the tool - "why is the build red", "what's left in the backlog", "get me the full job log, the browser truncates it", "close those stale tickets", "open a request to merge my branch", "clean up the branches of merged PRs", "write up the PR description", "did the deploy workflow run on that tag". Do NOT use for work that stays on the local machine (uncommitted diffs, reviewing the working tree, commit/rebase/squash/force-push, codebase-wide renames) or for other platforms (GitLab, Jenkins, CircleCI). Being inside a GitHub-hosted repo is not on its own a reason to use this.
---

# GitHub through the connector

Every read and write on GitHub goes through the GitHub MCP **connector**. It signs in by itself and works the same on a laptop and in a cloud session, where the `gh` CLI is blocked for issues and pull requests. Local `git` keeps its own jobs: commits, branches, pushes.

## Start here

1. **Find the connector.** Its tools are named `mcp__<server>__<tool>`; `<server>` differs per account, so recognise it by the tool name, for example `…__pull_request_read`. When the tools are deferred, load all the ones the task needs in one ToolSearch `select:` call. When the session has no such tool, stop and give the user the connector setup from `"${CLAUDE_PLUGIN_ROOT}/README.md"`.
2. **Read the project rules** before the first write or overview, where these files exist in the project root:
   - `.claude/skill-context/meyden-github/CONTEXT.md`
   - `.claude/skill-context/meyden-github/github/CONTEXT.md`

   They name local specifics: label vocabulary, integration branch, language of the issues. They can tighten the rules below; confirmations and the user's sign-off stay required whatever they say.
3. **Settle the scope.** `owner` and `repo` come from `git remote get-url origin`. When the project has a `.gitmodules`, its repositories belong to the scope too (rule 11).

## Guardrails: reads are free, writes land on a shared server

Read without asking. For a write, two questions decide.

**Did the user ask for this specific write?** If so, do it, say which repository and object you act on, and report the resulting URL. If not, leave it: a read-only question brings no comment, a request to comment is no request to approve, a request to open a PR is no request to merge it. The one write that follows from another is closing out finished work, which the user's sign-off covers (rule 2).

**Is it irreversible or high-impact?** These need an explicit yes *even when the user asked*, because the wording is often looser than the action. State the action and the repository, then wait:

- merging a PR, approving a review
- deleting anything: branches, files, labels, releases, run logs
- repository settings, rulesets, creating or forking a repository
- starting or rerunning a workflow that deploys rather than tests

**When nobody can answer** (a non-interactive run), do the writes that were plainly requested, skip the ones on this list, and report what you would have done.

## Rules

Read [references/conventions.md](references/conventions.md) when a rule seems wrong for the situation: it gives the reason behind each, and the reason usually names the exception.

**1. Every issue carries a status label, and you move it.** The lifecycle is *todo → doing → testing → done*. Set `doing` when implementation starts, `testing` when it goes to the user, `done` only at close. These transitions are bookkeeping and need no permission. The label *names* differ per project (`In Arbeit`, `Status: Doing`, `workflow::Doing` are one stage): match `list_label` by meaning. A stage without a label is skipped and named in your report.

**2. The user's sign-off closes an issue, and you do the closing without being asked.** Either of these is a sign-off:

- The user says the ticket or epic is finished, or that it works.
- The user tells you to merge its PR, and the work is verified: the test suite, an e2e run or your own check of the behaviour came back green, before or after the merge.

On a sign-off, run [Close out finished work](#close-out-finished-work) in the same turn. Without one the issue stays in `testing`, however green the tests and the deploy are.

**3. Reference issues in PR text and commits with `Part of #N`** (`Bezug: #N` on a German-language project). `Closes`, `Fixes` and `Resolves #N` act on merge: GitHub closes the issue and the user's acceptance test never happens. They act from the PR body, the merge commit message and any commit that reaches the default branch. A guard mod denies them in pull-request text; commits are yours to watch. If one got through, reopen the issue.

**4. Closing sets the `done` label and the closed state in one `issue_write` call**, so no closed issue lingers in the Testing column.

**5. Every commit references its issue** as `#NNN`. If none exists, create it first. In code comments `#NNN` only supplements a comment that explains itself.

**6. Epics get their own branch.** `epic/<n>-<slug>` off the integration branch, identically named in every affected repository, merged back only after the user's test passes. It survives every merge until the epic is finished, so see [Merge a PR](#merge-a-pr) for the setting that deletes it. Standalone bugfixes may go straight to the integration branch.

**7. Issue bodies open with a TL;DR and follow the house anatomy.** The TL;DR says in one or two sentences what is built and why. A work ticket then carries, in the project's language: the **problem** (the current state and why it cannot stay), a **solution plan** (numbered steps: what to change, how, and where, at the level of modules, interfaces and behaviour) and **acceptance criteria** as checkboxes. Its parent and its blockers are native links, never sections in the body. The bar: a developer or agent who opens the ticket with no other context knows exactly what to implement. Write requirements in your own words instead of quoting the user.

**8. Issue overviews show the user where to start:**

| ID | Description | Assignee | Suggestion |
| :-- | :-- | :-- | :-- |
| #412 | Worker drops queued tasks on restart | tovi | ✅ quick win |
| #418 | License gate before input validation | - | |

Drop the assignee column when every row is the user's own. With several repositories in scope, write IDs as `repo#N`. Leave blocked issues out, and list one in a separate section when its blocker just closed. The suggestion column claims "part of", "blocks" or "sub of" only after `issue_read` or `issue_dependency_read` showed it; a number typed into a title is often not linked, so say where the reading comes from ("laut Titel, auf GitHub nicht verknüpft").

**9. Reuse the labels that exist.** Boards, filters and automation key on the exact strings, so `bug` beside an existing `Type: Bug` splits them silently. Read `list_label` with `perPage: 100`, following pages, before you apply one. When nothing fits, leave the issue unlabelled and name the label you would add: creating one is the user's decision.

**10. After a planning round, write the plan onto the issues immediately**, each repository getting its part. An agreed plan that lives only in the chat is lost with the session.

**11. The repository you are in is the scope, submodules included.** Answer from that set. For "what is assigned to me", mention in one sentence how many issues lie outside it, as a bare count, and list them only when the user asks for more.

**12. Re-read after assigning and after bulk body updates.** GitHub reports success on writes it dropped, such as an assignee without access. After bulk body updates compare each title with its body, since a shift by one across a range is invisible otherwise.

## Which tool

The connector also offers tools for documents, automations and security alerts; this is the set for the work here.

| Work | Tools |
| :-- | :-- |
| Find issues | `list_issues` for a full list, `search_issues` for words or an assignee, `semantic_issue_similarity_search` for duplicates before creating one |
| Read an issue, its comments, its sub-issues | `issue_read` |
| Create, edit, label, assign, close | `issue_write`, `add_issue_comment` |
| Parent and child | `issue_write` with `parent_issue_number` for a new child, `sub_issue_write` for an existing one |
| Blocking | `issue_dependency_read`, `issue_dependency_write` |
| Pull requests | `pull_request_read`, `list_pull_requests`, `create_pull_request`, `update_pull_request`, `merge_pull_request` |
| Reviews | `pull_request_review_write`, `add_comment_to_pending_review`, `add_reply_to_pull_request_comment` |
| CI | `actions_list`, `actions_get`, `get_job_logs`, `actions_run_trigger` |
| Labels, releases | `list_label`, `label_write`, `list_releases`, `get_release_by_tag` |

What the schemas do not tell you:

- **`labels` and `assignees` in `issue_write` replace the whole set.** Read the issue first and send the complete new list: for a status move, every present label except the old status label, plus the new one.
- **`body` replaces the whole body.** To add to an issue, read it and send the full new text.
- **Lists stop at one page.** Follow `pageInfo.endCursor` through `after`, or `page`, before you count or call a list complete. Ask for only the `fields` you need, since bodies are large.
- **`sub_issue_write` wants the child's database `id`**, not its number. `issue_write` answers with that `id`: for an existing issue, update it with its unchanged title. `get_sub_issues` lists it too.
- **`update_issue_status` is GitHub's own planning status**, a different field from the status labels of rule 1, and its `Done` closes the issue. Use the labels.
- **"An interactive form has been shown to the user" means nothing was written.** The connector lacks the `mcp_apps_disable_form_deferral` feature. Stop, and give the user the header value from the README's connector table; the form itself may not be visible to them.
- **Issues and PRs share one number space**, so `#42` may be either. Across repositories write `owner/repo#N`.
- **Remote branches cannot be deleted through the connector.** See [Clean up branches](#clean-up-branches).

## Workflows

### Open a PR or rewrite its description

Read [references/pr-description.md](references/pr-description.md) before writing any PR description. Push the branch with `git`, then `create_pull_request`, or `update_pull_request` for an existing one.

### Review a PR

Read description, diff, files and existing comments with `pull_request_read` before you form an opinion, so you repeat no point already made. Anchor findings to lines: open a pending review with `pull_request_review_write` (`create` without `event`), add each finding with `add_comment_to_pending_review`, then `submit_pending` with `event: COMMENT`. `APPROVE` needs the user's yes.

### Merge a PR

1. Read the PR (`get`, `get_check_runs`). Draft, conflicts, or red or running checks go to the user before any merge.
2. After the user's yes, call `merge_pull_request` with `expectedHeadSha` set to the head SHA you read, so nothing unreviewed is merged; the guard denies a merge without it. Use the merge method the repository's recent merges show.
3. On "Base branch was modified", read the PR again and retry, three attempts at most. "Head branch was modified" means someone pushed since you read it: go back to step 1.
4. When the head branch has to survive (rule 6), check after the merge that it still exists: a repository setting deletes head branches automatically. Restore it with `git push origin <head-sha>:refs/heads/<branch>`.

**Done when** the PR reads `merged: true` and a branch that has to survive exists.

### Clean up branches

- **Remote:** after the user's yes, `git fetch origin`, confirm with `git merge-base --is-ancestor origin/<branch> origin/<target>` that every commit is in the target, then `git push origin --delete <branch>`. After a squash or rebase merge that check fails; there the merged PR's head SHA has to equal the branch tip. A cloud session may not delete remote branches, so name them for the user.
- **Local:** `git fetch --prune`, then look at the branches `git branch -vv` marks `gone`. Delete one with `git branch -D` only when `list_pull_requests` (`state: all`, `head: owner:branch`) shows its PR merged and the PR's head SHA equals the local tip. Keep the checked-out branch and those in other worktrees. Report each deleted branch with its commit, so it can be restored.

### Close out finished work

Runs on every sign-off (rule 2).

1. **Collect the candidates:** the open issues the PR's body and commits reference and, for an epic, the epic and its sub-issues.
2. **Pick the finished ones.** An issue is finished when the user said so, or when its work is in the merged PR and its acceptance criteria are met. Judge the criteria by the work: an unticked checkbox alone is no reason to keep an issue open. Blocked or partly done tickets, and issues the PR only mentions, stay open.
3. **Settle the verification.** When the only check runs after the merge, close once it is green. If it is red, or nothing was checked and the user did not call the work finished, leave the issues in `testing`.
4. **Close each** with one `issue_write`: `state: closed`, `state_reason: completed`, and `labels` as the present set without the old status label and workflow labels such as `ready-for-agent` or the blocked label, plus the `done` label. Type, priority and area labels stay.
5. **Close the epic last**, the same way, once it has no open sub-issue.

**Done when** every candidate is either closed without a leftover workflow label or named in your report with the reason it stays open.

### Triage a CI failure

1. For a PR, `pull_request_read` with `get_check_runs` lists every check; the run ID is in each `details_url`. For a branch, `actions_list` with `list_workflow_runs` filtered by branch. One commit can have several runs, one per workflow, so look at all of them.
2. `get_job_logs` with `run_id`, `failed_only: true` and `return_content: true`. Leave `tail_lines` at 500 or raise it, because the last lines are often only clean-up steps.
3. A run that concluded `startup_failure` has no jobs and no logs: the workflow file did not parse. Read that file, and run `actionlint` on it when it is installed.

**Done when** you can quote the error itself from the log or the workflow file. Propose a fix only then.

### Break large work into an epic

Work that splits into several tickets is an **epic**: an ordinary issue titled `[Epic] …` that owns them. A lone bug report or a single improvement stays standalone.

1. Propose the breakdown, and create it once the user agreed.
2. Create the epic first. Its body opens with a TL;DR, then records the starting position and the decisions of the planning round, the *why* no child carries.
3. Create each ticket with `parent_issue_number`. Membership lives only in that link: GitHub renders the list, and a copy in the body goes stale.
4. Write what has to wait for what with `issue_dependency_write`. Blocking is separate from membership and may cross repositories.

Group beyond one epic with the project's existing labels; a milestone adds a due date.

**Done when** `get_sub_issues` on the epic returns every ticket and each blocking edge reads back.
