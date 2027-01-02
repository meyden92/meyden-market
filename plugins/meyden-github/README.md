# Meyden GitHub

GitHub issues, pull requests and CI through the GitHub MCP connector, with the organisation's
issue lifecycle and PR conventions enforced.

## What you get

**One skill**, `/meyden-github:github`. It fires on its own when the work matches, in German or
English. It holds the rules (status labels, sign-off before closing, issue and PR anatomy, label
reuse) and says which connector tool does what.

**A guard mod** that runs in every session, whether or not the skill loaded. It denies, in the
connector's pull-request tools and in `gh pr create|edit|merge` run through Bash, PowerShell or
Monitor:

- pull-request or merge text with `Closes/Fixes/Resolves #N`, because GitHub would close the issue before you tested it
- a merge that does not name the commit it was reviewed at (`expectedHeadSha`, `--match-head-commit`)

It reads the command line itself, so text in a file passed with `--body-file` is not checked.

## The connector

Every GitHub call goes through the GitHub MCP connector of your claude.ai account. Nothing has to be
installed on the machine, and it works in cloud sessions where the connector is enabled. Each
developer adds it once as a custom connector, in the desktop app under Settings → Plugins:

| Field | Value |
| :-- | :-- |
| URL | `https://api.githubcopilot.com/mcp/` |
| OAuth client ID and secret | leave empty |
| Request header `X-MCP-Toolsets` | `all` |
| Request header `X-MCP-Features` | `issue_dependencies,duplicate_detection,mcp_apps_disable_form_deferral` |

Then connect and sign in to GitHub. Things to get right:

- Use exactly this URL. Variants such as `…/mcp/x/all` ask for an OAuth client ID of your own.
- Without the headers the connector works but lacks tools the skill needs, such as CI logs, labels and blocking links.
- The headers cannot be changed later. To change one, remove the connector and add it again.
- For private repositories and for writing, the connector's page links to GitHub under **Repository access**: install the app there for the repositories you work in.
- `mcp_apps_disable_form_deferral` lets Claude write directly. Without it the connector answers every new or edited issue and pull request with a form you have to submit, and the desktop app may not show that form.

The built-in "GitHub" integration on claude.ai only reads files and does not replace this connector.

## What a GitHub question covers

The repository you are standing in, **and its submodules**, taken from `.gitmodules` so the ones
not yet checked out count too. Going wider is a separate question: an overview of your own issues
ends with a bare count of what lies outside, and lists it when you ask.

## Project-specific rules

```
<project>/.claude/skill-context/meyden-github/CONTEXT.md          # every skill
<project>/.claude/skill-context/meyden-github/github/CONTEXT.md   # github only
```

The skill reads them before it writes: this project's label vocabulary, its integration branch.
They add to the skill's own rules and never license skipping a confirmation, a verification step
or a destructive-operation prompt.

## Limits

- The connector cannot delete remote branches. The skill uses `git push origin --delete` for that, which cloud sessions may refuse.
- It cannot upload images, so screenshots for a pull request are attached in the browser.

## Configuration

None. The connector owns the GitHub sign-in, so the plugin holds no credentials.

Tested with Claude Code 2.1.333. The module registers these hooks and makes no `$` calls:

```
hooks: tool.call{tool=Bash|PowerShell|Monitor}, tool.call{tool=/^mcp__.+__(?:create|update|merge)_pull_request$/}
```

## Credits

The PR description template (`skills/github/references/pr-description.md`) is adapted from Matt
Pocock's [`pr`](https://github.com/mattpocock/skills) skill. Its Summary section is Dex Horthy's
[`show-me`](https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md)
skill (HumanLayer), reproduced almost word for word and aimed at a diff instead of a live
conversation.
