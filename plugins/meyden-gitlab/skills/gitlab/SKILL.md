---
name: gitlab
description: Work with GitLab through the GitLab MCP connector - merge requests, issues, tasks and epics, pipelines and job logs, releases, labels, milestones, on gitlab.com or a self-managed instance. Covers the issue lifecycle, merge-request conventions and the MR description template, which connector tool does what, the traps in them, and which writes need confirming first.
when_to_use: Use when the thing being asked about lives on GitLab rather than in the local working tree (a merge request, an issue, task or ticket, a pipeline or job that ran in CI, a release, labels, milestones, reviews), even when the user never says "GitLab". Typical phrasings, none of which name the tool - "why is the pipeline red", "what's left in the backlog", "get me the full job log", "close those stale tickets", "open an MR for my branch", "clean up the branches of merged MRs", "write up the MR description". Do NOT use for work that stays on the local machine (uncommitted diffs, reviewing the working tree, commit/rebase/squash/force-push, codebase-wide renames) or for other platforms (GitHub, Jenkins, CircleCI). Being inside a GitLab-hosted repo is not on its own a reason to use this.
---

# GitLab through the connector

Every read and write on GitLab goes through the GitLab MCP **connector**, which signs in by itself. Local `git` keeps its own jobs: commits, branches, pushes.

## Start here

1. **Find the connector.** Its tools are named `mcp__<server>__<tool>`; `<server>` differs per account, so recognise it by the tool name, for example `…__accept_merge_request`. When the tools are deferred, load all the ones the task needs in one ToolSearch `select:` call. When the session has no such tool, stop and give the user the connector setup from `"${CLAUDE_PLUGIN_ROOT}/README.md"`.
2. **Read the project rules** before the first write or overview, where these files exist in the project root:
   - `.claude/skill-context/meyden-gitlab/CONTEXT.md`
   - `.claude/skill-context/meyden-gitlab/gitlab/CONTEXT.md`

   They name local specifics: label vocabulary, integration branch, language of the issues. They can tighten the rules below; confirmations and the user's sign-off stay required whatever they say.
3. **Settle the scope.** `project_id` is the full path from `git remote get-url origin` without host and `.git`, subgroups included (`group/subgroup/project`). A connector serves one GitLab instance: when `get_project` cannot find the path, compare the remote's host with the `web_url` `get_user` (`me: true`) returns before you call the project missing. When the project has a `.gitmodules`, its projects belong to the scope too (rule 11).

## Guardrails: reads are free, writes land on a shared server

Read without asking. For a write, two questions decide.

**Did the user ask for this specific write?** If so, do it, say which project and object you act on, and report the resulting URL. If not, leave it: a read-only question brings no comment, a request to comment is no request to approve, a request to open an MR is no request to merge it. The one write that follows from another is closing out finished work, which the user's sign-off covers (rule 2).

**Is it irreversible or high-impact?** These need an explicit yes *even when the user asked*, because the wording is often looser than the action. State the action and the project, then wait:

- merging an MR, arming auto-merge, approving an MR
- deleting anything: branches, files, pipelines
- creating or forking a project
- starting, retrying or playing a job or pipeline that deploys rather than tests

**When nobody can answer** (a non-interactive run), do the writes that were plainly requested, skip the ones on this list, and report what you would have done.

## Rules

Read [references/conventions.md](references/conventions.md) when a rule seems wrong for the situation: it gives the reason behind each, and the reason usually names the exception.

**1. Every issue carries a status label, and you move it.** The lifecycle is *todo → doing → testing → done*. Set `doing` when implementation starts, `testing` when it goes to the user, `done` only at close. These transitions are bookkeeping and need no permission. The label *names* differ per project (`In Arbeit`, `Status: Doing`, `workflow::Doing` are one stage): match `search_labels` by meaning. A stage without a label is skipped and named in your report.

**2. The user's sign-off closes an issue, and you do the closing without being asked.** Either of these is a sign-off:

- The user says the ticket or epic is finished, or that it works.
- The user tells you to merge its MR, and the work is verified: the test suite, an e2e run or your own check of the behaviour came back green, before or after the merge.

On a sign-off, run [Close out finished work](#close-out-finished-work) in the same turn. Without one the issue stays in `testing`, however green the tests and the deploy are.

**3. Reference issues in MR text and commits with `Part of #N`** (`Bezug: #N` on a German-language project). GitLab acts on every form of *close*, *fix*, *resolve* and *implement* in front of an issue reference (`Closes #N`, `Fixing #N`, `Implements #N`): the merge closes the issue and the user's acceptance test never happens. The words act from the MR title and description, the merge commit message and any commit that reaches the default branch. A guard mod denies them in merge-request text; commits are yours to watch. If one got through, reopen the issue.

**4. Closing sets the `done` label and the closed state in one `save_work_item` call**, so no closed issue lingers in the Testing column.

**5. Every commit references its issue** as `#NNN`. If none exists, create it first. In code comments `#NNN` only supplements a comment that explains itself.

**6. Epics get their own branch.** `epic/<n>-<slug>` off the integration branch, identically named in every affected project, merged back only after the user's test passes. It survives every merge until the epic is finished, so see [Merge an MR](#merge-an-mr) for the setting that deletes it. Standalone bugfixes may go straight to the integration branch.

**7. Issue bodies open with a TL;DR and follow the house anatomy.** The TL;DR says in one or two sentences what is built and why. A work ticket then carries, in the project's language: the **problem** (the current state and why it cannot stay), a **solution plan** (numbered steps: what to change, how, and where, at the level of modules, interfaces and behaviour) and **acceptance criteria** as checkboxes. Its parent is a native link, never a section in the body; its blockers are the `Blocked by` line of rule 13. The bar: a developer or agent who opens the ticket with no other context knows exactly what to implement. Write requirements in your own words instead of quoting the user.

**8. Issue overviews show the user where to start:**

| ID | Description | Assignee | Suggestion |
| :-- | :-- | :-- | :-- |
| #412 | Worker drops queued tasks on restart | tovi | ✅ quick win |
| #418 | License gate before input validation | - | |

Drop the assignee column when every row is the user's own. With several projects in scope, write IDs as `project#N`. Leave blocked issues out, and list one in a separate section when its blocker just closed. The suggestion column claims "part of" or "blocks" only after `get_work_item` showed the parent or the `Blocked by` line; a number typed into a title is often not linked, so say where the reading comes from ("laut Titel, in GitLab nicht verknüpft").

**9. Reuse the labels that exist.** Boards, filters and automation key on the exact strings, so `bug` beside an existing `Type: Bug` splits them silently. Read `search_labels` before you apply one. When nothing fits, leave the issue unlabelled and name the label you would add: creating one is the user's decision, and they do it in GitLab under Manage → Labels, because the connector has no tool for it.

**10. After a planning round, write the plan onto the issues immediately**, each project getting its part. An agreed plan that lives only in the chat is lost with the session.

**11. The project you are in is the scope, submodules included.** Answer from that set. For "what is assigned to me", mention in one sentence how many issues lie outside it, as a bare count, and list them only when the user asks for more.

**12. Read back what you changed on a work item.** `save_work_item` answers with title and state only and reports success for changes it dropped. After assigning, setting a parent or editing bodies in bulk, `get_work_item` shows what really holds.

**13. Blockers are one line in the blocked ticket's body:** `Blocked by #12, #15`, directly under the TL;DR (`Blockiert durch #12, #15` on a German-language project). GitLab's native blocking links need a paid tier and the connector cannot read them back, so this line is the only record. Update it with `description_edits` when a blocker changes. A ticket is unblocked once every issue in that line is closed.

## Which tool

| Work | Tools |
| :-- | :-- |
| Find issues and tasks | `list_work_items` (`types: ["ISSUE", "TASK"]`), `search` with scope `work_items` for words |
| Read one, its comments, its merge requests | `get_work_item` with `include` |
| Create, edit, label, assign, close | `save_work_item`, `save_note` |
| Children of an epic | `list_work_items` with `parent_iid` and `state: all` |
| Merge requests | `get_merge_request` with `include`, `list_merge_requests`, `save_merge_request`, `accept_merge_request` |
| Reviews | `save_merge_request_review` |
| CI | `list_pipelines`, `get_pipeline`, `get_job`, `validate_ci_file`, `save_pipeline`, `save_pipeline_job` |
| Labels, releases, members | `search_labels`, `list_releases`, `list_project_members` |

What the schemas do not tell you:

- **A merge request creates labels it does not know.** One typo in `labels` or `add_labels` of `save_merge_request` adds a label to the project, without a word in the answer. Send only names `search_labels` returned. `save_work_item` refuses unknown names.
- **`labels` in `save_merge_request` replaces the whole set**; use `add_labels` and `remove_labels`. On a work item those two are the only way to change labels.
- **An issue cannot be the child of an issue.** The children of an epic issue are of type `Task`. An existing issue joins an epic only after the user changed its type to Task in GitLab (the work item's `⋮` menu).
- **A child cannot be taken off its parent.** An empty `parent_id` reports success and changes nothing. The user removes it in GitLab.
- **`parent_id` wants the global id** (`gid://gitlab/WorkItem/…`), which `save_work_item` and every list return, not the `#` number.
- **`list_work_items` rows carry no labels, assignees or body.** Read the single item for those, or filter by `label_name` and `assignee_usernames`.
- **Lists stop at one page.** Follow `pageInfo.endCursor` through `after` before you count or call a list complete; pipelines and branches page with `page`.
- **A line starting with `/` is refused** in descriptions and comments, as GitLab would run it as a quick action. Put paths and commands in backticks or after other text.
- **Issues and tasks share `#N`, merge requests have their own numbers, `!N`.** Across projects write `group/project#N`.
- **Remote branches cannot be deleted through the connector.** See [Clean up branches](#clean-up-branches).

## Workflows

### Open an MR or rewrite its description

Read [references/mr-description.md](references/mr-description.md) before writing any MR description. Push the branch with `git`, then `save_merge_request`: without `merge_request_iid` it always creates a new one, so look for an open MR of the branch first. For an epic branch pass `remove_source_branch: false`.

### Review an MR

Read description, diff and existing discussions with `get_merge_request` before you form an opinion, so you repeat no point already made; `detail: full_patch` has to be requested with `diffs` alone. Post all findings in one `save_merge_request_review` call with `method: submit_review`, each in `comments` on its `file` and `new_line`, plus a `summary`. `approve` needs the user's yes and takes the head `sha` you reviewed.

### Merge an MR

1. Read the MR with `include: ["pipelines", "approvals"]`. Draft, conflicts, unresolved discussions, or a red or running pipeline go to the user before any merge. `MERGEABLE` says nothing about the pipeline: unless the project requires a green one, GitLab merges a red MR.
2. After the user's yes, call `accept_merge_request` with `sha` set to the `diffHeadSha` you read, so nothing unreviewed is merged. Set `squash` the way the project's recent merges show. Set `should_remove_source_branch: false` when the branch has to survive (rule 6); otherwise many projects delete it on merge.
3. The answer `merging` is a start, not a result. Read the MR until its state is `merged`.
4. "The merge-head is not at the anticipated SHA" means someone pushed since you read it: go back to step 1.
5. Check that a branch that has to survive still exists, and restore it with `git push origin <head-sha>:refs/heads/<branch>` if not.

**Done when** the MR reads `merged` and a branch that has to survive exists.

### Clean up branches

- **Remote:** after the user's yes, `git fetch origin`, confirm with `git merge-base --is-ancestor origin/<branch> origin/<target>` that every commit is in the target, then `git push origin --delete <branch>`. After a squash merge that check fails; there the merged MR's `diffHeadSha` has to equal the branch tip. When the push is refused, name the branches for the user.
- **Local:** `git fetch --prune`, then look at the branches `git branch -vv` marks `gone`. Delete one with `git branch -D` only when its MR is merged and that MR's `diffHeadSha` equals the local tip. Keep the checked-out branch and those in other worktrees. Report each deleted branch with its commit, so it can be restored.

### Close out finished work

Runs on every sign-off (rule 2).

1. **Collect the candidates:** the open issues the MR's description and commits reference and, for an epic, the epic and its children.
2. **Pick the finished ones.** An issue is finished when the user said so, or when its work is in the merged MR and its acceptance criteria are met. Judge the criteria by the work: an unticked checkbox alone is no reason to keep an issue open. Blocked or partly done tickets, and issues the MR only mentions, stay open.
3. **Settle the verification.** When the only check runs after the merge, close once it is green. If it is red, or nothing was checked and the user did not call the work finished, leave the issues in `testing`.
4. **Close each** with one `save_work_item`: `state: closed`, `add_labels` with the `done` label, and `remove_labels` with the old status label and workflow labels such as `ready-for-agent` or the blocked label.
5. **Close the epic last**, the same way, once it has no open child.

**Done when** every candidate is either closed without a leftover workflow label or named in your report with the reason it stays open.

### Triage a CI failure

1. Find the pipeline: `get_merge_request` with `include: ["pipelines"]` for an MR, `list_pipelines` with `ref` for a branch. One commit can have several, a branch and a merge-request pipeline.
2. `get_pipeline` with `include: ["jobs"]` and `job_status: failed`. When no job failed there, look at `downstream_pipelines` the same way.
3. `get_job` with `include: ["log"]`, `from: end` and a `byte_limit` of 20000. Read further back when the last lines are only clean-up.
4. A pipeline without jobs did not get past its configuration: run the `.gitlab-ci.yml` through `validate_ci_file`.

**Done when** you can quote the error itself from the log or the configuration. Propose a fix only then.

### Break large work into an epic

Work that splits into several tickets is an **epic**: an issue titled `[Epic] …` whose tickets are its child tasks. This works on every GitLab tier, where GitLab's own epics need a paid one. A lone bug report or a single improvement stays a standalone issue.

1. Propose the breakdown, and create it once the user agreed.
2. Create the epic first with `type_name: Issue`. Its body opens with a TL;DR, then records the starting position and the decisions of the planning round, the *why* no child carries.
3. Create each ticket with `type_name: Task` and the epic's global id as `parent_id`, blockers first, so each `Blocked by` line (rule 13) can name real numbers. Membership lives only in the parent link: GitLab renders the list, and a copy in the epic's body goes stale.

Group beyond one epic with the project's existing labels; a milestone adds a due date.

**Done when** `list_work_items` with the epic's `parent_iid` returns every ticket and every blocked ticket carries its line.
