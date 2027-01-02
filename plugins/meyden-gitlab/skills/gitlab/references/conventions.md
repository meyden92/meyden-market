# Why the mandatory conventions exist

SKILL.md states the rules; this file states what each one cost before it became a rule, and where the genuine exceptions are. Read it when a rule looks like it's getting in the way: the reasoning usually names the exception, and a rule you understand survives a situation its author didn't foresee.

## 1. Status labels and the lifecycle

**Rule:** every issue carries a status label; move it to `doing` at implementation start, `testing` at handover, `done` at close. Don't ask permission.

Boards are organised into columns by label. An issue whose label says `Todo` while someone is actively working on it makes the board lie, and the board is how everyone else decides what to pick up. Asking before each transition is noise; nobody has ever said no.

**Why the names are discovered rather than fixed:** the *stage* is universal, the vocabulary is per project. `In Arbeit`, `Status: Doing`, `workflow::Doing` and `in progress` are the same stage. Match on the label's value, ignoring prefix and case.

**No label cleans up after itself.** Only scoped labels (`workflow::Doing`) exclude each other, and only on a paid tier. Everywhere else `Status: Doing` stacks silently next to `Status: Todo` and the issue appears in two columns. A status move therefore always removes the previous stage label in the same call.

**Exception:** a project with no status labels at all. Don't create them; say which stage you'd have set and move on. Adding a label is a project-wide change that reshapes everyone's board.

## 2. Closing follows the user's sign-off

**Rule:** close when the user calls the work finished, or tells you to merge it and it was verified green. Then close without being asked. Green tests, a clean deploy, or a commit saying "manually verified" are no sign-off by themselves.

The failure this prevents is specific: an issue was closed on the strength of passing tests and a correct image SHA, and the user immediately found a real behavioural inconsistency in the UI that no test covered. Automated tests verify what someone thought to assert. User-visible inconsistency is exactly the class they miss.

**How to handle "tests pass, it's deployed":** don't offer three options. Say what was verified and ask them to check the specific thing in the UI. Then wait.

**Why a merge order counts:** the rule once asked for a separate confirmation per issue. Users who had ordered the merge of tested work then had to ask for the closing as well, every time, and finished issues sat in the Testing column. Whoever orders the merge of verified work has accepted it. The meaning is the gate, not a particular phrasing: "passt" counts too.

**If a defect turns up after closing:** reopen the issue and set it back to `doing`.

## 3. Closing keywords in MR text

**Rule:** never a form of *close*, *fix*, *resolve* or *implement* in front of an issue reference, in an MR or in a commit landing on the default branch. Use `Bezug: #N` or `Part of #N`.

This is the single most effective way to break rule 2, and it doesn't look like a rule violation while you're doing it. The line reads as a cross-reference. It behaves as an action: on merge, GitLab closes the referenced issue. No close command is ever typed, no confirmation is ever sought, and the effect is only visible on the issue *after* the merge, by which point the acceptance window has silently closed. `Implements #N` is the one that surprises people who come from GitHub, where it does nothing. The guard mod watches the merge-request tools of the connector and `glab mr create|update|merge`.

The behaviour can be switched off per project (Settings → Repository → Branch defaults → "Auto-close referenced issues on default branch"); that is a decision for the user.

**Exception:** none through the guard. When the merge really does complete a chore issue, close that issue yourself after the merge.

**If it already happened:** reopen the issue and get the acceptance done. Treating it as finished because GitLab said so hands the user a decision they never got to make.

## 4. Closing sets the label too

**Rule:** the `done` label and the closed state go out together.

A `closed` issue still carrying `Testing` keeps showing in the Testing column and reads as outstanding work.

## 5. Commits reference their issue

**Rule:** every commit message contains `#NNN`. No issue exists? Create one first.

The issue is where the design context lives, and the commit is the durable pointer to it, more robust than `git blame` across refactors. "Commit without an issue" is not an option to offer, because the missing issue is exactly the context someone will want later.

Mind rule 3 here: a closing keyword in front of the `#NNN` in a commit that lands on the default branch auto-closes the issue.

**In code comments, `#NNN` is a supplement, never the whole comment.** `// #418` alone records who and when, not what and why, and forces a round-trip into the tracker for anyone reading the code, including readers who have no tracker access after a migration. Write the reason, then attach the number:

- Good: `// Gate before input validation so unlicensed modules fail closed (#418)`
- Anti-pattern: `// #418`

## 6. Epic branches

**Rule:** `epic/<n>-<slug>` off the integration branch, one identically named branch per affected project, merged back only after the user's test passes, and never letting a merge delete the branch.

With several people working in parallel, an unprotected integration branch protects nothing. Epic branches make review possible and keep half-finished epics out of the shared state.

**Branch survival is decided in three places.** The project's default ("Enable 'Delete source branch' option by default", on for new projects) presets every new MR, the MR carries its own flag, and the merge call can set it again. An epic typically merges more than once (an intermediate state goes out for testing, work continues), so the flag is switched off on the MR and in the merge call, and the branch is checked afterwards.

Rebase or merge the integration branch into the epic branch regularly so the drift stays small; a long-lived epic branch that never syncs turns into a conflict resolution project of its own.

**Exception:** standalone bugfixes and small changes with no epic go directly to the integration branch.

## 7. TL;DR first, the house anatomy, and no verbatim quotes

**Rule:** every issue body opens with a one-or-two-sentence summary; a work ticket then carries problem, solution plan, acceptance criteria, and dependencies. Requirements are written in your own words.

Most people meet an issue as a single line in a long list, or in a notification email showing only the opening text. A leading summary makes it triageable without opening it. Without one, the reader has to parse a dense problem statement to work out whether it concerns them.

**Why the anatomy is mandatory:** a ticket is implemented by someone (human or agent) who was not in the planning conversation. A thin ticket ("add the export button" plus two checkboxes) forces them to re-derive the plan, and they will re-derive a different one: the wrong layer, the wrong module, a fallback nobody wanted. The solution plan is where the planning session's understanding survives: numbered steps, each saying what to change, how, and where at the level of modules, interfaces and behaviour. The acceptance criteria state the observable outcomes that make the ticket closeable, not implementation steps restated as checkboxes. The parent is a native link, the blockers are the `Blocked by` line (rule 13), and related issues are mentioned in the body.

**How precise "where" should be depends on when the ticket is written.** A bug ticket filed against code that is broken *today* may pin exact locations: that precision is the value. A ticket cut from a planning session lands days or weeks before implementation starts; file paths and directory structure written then go stale before anyone reads them, so name modules and components by their domain names instead and let the implementer find the current location.

**Why not quote the user:** an issue is a requirements document, not a chat transcript. "User wants: X should do Y" reads as an unprocessed recording, and it demonstrates no understanding of the requirement, which is the actual value being added. Write "X should do Y". Naming the source ("from the planning session") is fine; reproducing the wording is not.

Match the project's existing language. In a German-language project write German with proper umlauts (ä/ö/ü/ß, never ae/oe/ue/ss).

## 8. Overviews are tables

**Rule:** `ID | Description | Assignee | Suggestion`, blocked issues hidden.

A table is read far faster than a bulleted list, and the suggestion column answers the question that actually follows an overview (*where should I start?*) without the user having to extract it from a paragraph.

The assignee column earns its place because "who is on this?" is the other question every overview prompts. When every row is the user's own, it holds one repeated name and is dropped.

**The suggestion column is where invented structure gets in.** It invites an ordering, and an ordering needs relationships, so "sub of", "part of", "blocks" appear next to issues whose hierarchy was never queried. Titles are the usual source. A team that numbers its breakdown in the title (`… (Sub 2 of #NNN)`) is describing an intention, and the parent behind it is frequently never set, so the numbers read like structure while GitLab holds none. Someone planning around that ordering is planning around a fiction, and the mismatch is worth reporting in its own right.

`list_work_items` with `parent_iid` returns the real children, `get_work_item` the parent and the body with its `Blocked by` line. One call settles it. Without the call the relationship is still worth mentioning, as a reading, marked as one. *"Laut Titel ein Kind von #NNN, in GitLab nicht verknüpft"* tells the user both what you saw and what you did not check.

**Blocked issues are hidden by default** because they aren't actionable and they make a backlog read longer than it is. When one becomes relevant, because its precondition just cleared, put it in a separate section below the table with a heading that says so, rather than mixing it back in.

## 9. Reuse existing labels

**Rule:** read the project's labels and pick from them. Don't create near-duplicates.

Boards, saved filters and automation key on exact label strings. Adding `bug` to a project that already has `Type: Bug` splits the taxonomy silently: the new issue appears on no board, matches no filter, and nothing errors. It surfaces weeks later as a report with wrong numbers.

**A merge request adds labels on its own.** `save_merge_request` creates every label name it does not know and says nothing about it, so a typo there ends up in the project's vocabulary. Work items refuse unknown names.

Map the user's wording onto what exists: "this is a bug" becomes the project's `Type: Bug`. If nothing genuinely fits, leave it unlabelled and say which label you'd suggest adding.

## 10. Plans go onto the issues immediately

**Rule:** after a planning round, split the plan across the relevant issues without being asked.

A plan that exists only in the conversation is gone when the session ends, and the next person, including a later session, starts from nothing. Each repo gets the part that concerns it.

`description_edits` replaces single passages and fails when the text has changed since you read it; prefer it to sending the whole body, which overwrites what someone else wrote meanwhile.

## 11. The repository is the scope, submodules included

**Rule:** answer from this repository and its submodules unless the user asked for more, and label it when you go wider.

An account-wide search is the tempting one: it returns everything assigned to the user in one call and looks like a complete answer. It is a complete answer to a question nobody asked. Someone working in one repository who asks "what is assigned to me" means *here*, and a listing that mixes in four dormant tickets from projects they left two years ago is worse than a short one: they now have to filter it themselves, and the filtering is exactly what they delegated.

Submodules are not a separate scope. A superproject that carries its code in submodules is one piece of work, and answering only from the superproject describes almost none of it, since most of the open issues live in the children. Take the set from `.gitmodules` rather than from the working tree, because in a fresh clone most submodules are not checked out yet and iterating directories would find a minority of them and report it as the whole.

Out-of-scope results get a count and nothing else. Naming them (reference, repo, title) puts them in front of someone who asked about this repository, and once they are on screen they have to be read and dismissed one by one. That is the work the scope was supposed to do. The count exists only so the user can tell that a wider question is available to ask.

Going wider is legitimate; it has to be asked for. What is never acceptable is presenting an account-wide result as though it were the repository's: the user cannot tell from the output, and will act on it as if it were scoped.

## 12. Read back what you changed

**Rule:** read a work item again after assigning it, setting its parent, or editing bodies in bulk.

GitLab's answer to a write holds the title and the state, nothing of what you changed, and it reports success for changes it dropped. An emptied `parent_id` is the reliable example: the call succeeds and the ticket stays under its epic.

**Bulk body updates need a per-issue check** of title against body. An off-by-one across a range of issues, each plan landing on its neighbour, produces no error at all and is invisible until someone opens one and finds the wrong content.

## 13. Break work down into child tasks, and write down what blocks what

**Rule:** an issue that decomposes into steps gets those steps as **child tasks**, not as a checklist buried in the description. Ordering constraints get a `Blocked by` line in the ticket that waits.

The description of a multi-step issue is the worst place to track its steps: it has no state, so nothing rolls up, nobody can be assigned a step, and "how far along is this?" can only be answered by reading prose. Child tasks give the parent a progress count and each step its own assignee, labels and close event.

**Why tasks:** GitLab's hierarchy has type rules. An issue takes tasks as children and refuses issues; GitLab's own epics take issues, but need a paid tier. An issue titled `[Epic] …` with tasks works everywhere.

**Why a line of text for blockers:** native `blocks` links need a paid tier, and even where they exist the connector does not show them when it reads a work item. A relation the next agent cannot read does not order anything. `relates_to` links would look like an order without being one, so leave them out. The line can go stale, which is why it is edited whenever a blocker changes.

**Propose the breakdown before creating it.** Filing fifteen tickets nobody asked for is noisy and tedious to undo. Once agreed, create the parent first so the children have something to attach to.
