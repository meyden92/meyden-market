# Meyden GitLab

GitLab issues, merge requests and CI through the GitLab MCP connector, with the organisation's
issue lifecycle and MR conventions enforced. Works with gitlab.com and self-managed instances.

## What you get

**One skill**, `/meyden-gitlab:gitlab`. It fires on its own when the work matches, in German or
English. It holds the rules (status labels, sign-off before closing, issue and MR anatomy, label
reuse) and says which connector tool does what.

**A guard mod** that runs in every session, whether or not the skill loaded. It denies, in the
connector's merge-request tools and in `glab mr create|update|merge` run through Bash, PowerShell or
Monitor:

- merge-request or merge text with `Closes/Fixes/Resolves/Implements #N`, because GitLab would close the issue before you tested it
- a merge that does not name the commit it was reviewed at (`sha`, `--sha`)

It reads the command line itself, so text taken from a file is not checked. It knows GitLab's default
closing words; a pattern your instance changed is not covered.

## The connector

Every GitLab call goes through the MCP server built into GitLab. GitLab 19.2 or later offers it on
every tier. Each developer adds it once as a custom connector, in the desktop app under Settings →
Plugins:

| Field | Value |
| :-- | :-- |
| URL | `https://<your-gitlab-host>/api/v4/mcp` |
| OAuth client ID and secret | leave empty |
| Request headers | none needed |

Then connect and sign in to GitLab. One connector serves one GitLab instance.

Optional headers, which cannot be changed after the connector was added:

- `X-Gitlab-Enabled-Mcp-Server-Toolsets: all` adds the opt-in toolsets. Without a paid license that is mainly reading the wiki.
- `X-Gitlab-Mcp-Server-Tool-Name-Prefix` must stay unset: the guard and the skill recognise the tools by their names.

On a self-managed instance an administrator controls two settings:

- Admin → Settings → General → Visibility and access controls → **MCP client access** has to allow connections. It does by default.
- Admin → Settings → Network → **GitLab MCP server rate limits** is off by default.

## What works differently from GitHub

- **Epics** are issues titled `[Epic] …` with tasks as children, because GitLab's own epics need a paid tier.
- **Blockers** are a `Blocked by #N` line in the ticket. Native blocking links need a paid tier, and the connector cannot read them.
- **Labels** have to be created in GitLab under Manage → Labels.
- **Taking a ticket off its epic** is done in GitLab too.

## Project-specific rules

```
<project>/.claude/skill-context/meyden-gitlab/CONTEXT.md          # every skill
<project>/.claude/skill-context/meyden-gitlab/gitlab/CONTEXT.md   # gitlab only
```

The skill reads them before it writes: this project's label vocabulary, its integration branch.
They add to the skill's own rules and never license skipping a confirmation, a verification step
or a destructive-operation prompt.

## Limits

- The connector cannot delete remote branches outside a merge. The skill uses `git push origin --delete` for that.
- It cannot upload images, so screenshots for a merge request are attached in the browser.

## Configuration

None. The connector owns the GitLab sign-in, so the plugin holds no credentials.

The module registers these hooks and makes no `$` calls:

```
hooks: tool.call{tool=Bash|PowerShell|Monitor}, tool.call{tool=/^mcp__.+__(?:save|accept)_merge_request$/}
```

## Credits

The MR description template (`skills/gitlab/references/mr-description.md`) is adapted from Matt
Pocock's [`pr`](https://github.com/mattpocock/skills) skill. Its Summary section is Dex Horthy's
[`show-me`](https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md)
skill (HumanLayer), reproduced almost word for word and aimed at a diff instead of a live
conversation.
