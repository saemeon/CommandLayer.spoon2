<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/git.js. -->

# Git

Runs git on a repository you pick: clone, pull, push and sync, and the work with branches and stashes. Asks before it pushes or deletes.

Version 0.1.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/git.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Git%3A%20)

## Before you start

- It can use gh: `brew install gh, to find repositories to clone by name`.

## How to use it

```launcher
# A command asks for the repository, then for the branch
type checkout
press return
press return
press down
```

## Commands

| Command | Id |
| --- | --- |
| Apply Stash… | `git.stashApply` |
| Checkout to… | `git.checkout` |
| Clone… | `git.clone` |
| Create Branch… | `git.branch` |
| Delete Branch… | `git.deleteBranch` |
| Drop Stash… | `git.stashDrop` |
| Fetch | `git.fetch` |
| Fetch (Prune) | `git.fetchPrune` |
| Fetch From All Remotes | `git.fetchAll` |
| Init | `git.init` |
| Merge Branch… | `git.merge` |
| Pop Latest Stash | `git.stashPopLatest` |
| Pop Stash… | `git.stashPop` |
| Publish Branch | `git.publish` |
| Pull | `git.pull` |
| Pull (Rebase) | `git.pullRebase` |
| Push | `git.push` |
| Rebase Branch… | `git.rebase` |
| Rename Branch… | `git.renameBranch` |
| Stash | `git.stash` |
| Stash (Include Untracked) | `git.stashIncludeUntracked` |
| Sync | `git.sync` |
| Undo Last Commit | `git.undoCommit` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `git.cloneRoots` |  | Folders offered to clone into; ~ is your home folder. |
| `git.confirmDestructive` | `true` | Ask before deleting a branch or dropping a stash. |
| `git.confirmPush` | `true` | Ask before Push, Sync and Publish Branch. |
| `git.searchLimit` | `25` | The most repositories gh finds for a clone. |

## What leaves this Mac

Clone, pull, push and sync talk to the server of the repository.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- Kinds of rows: `branch`, `stash`.
- Context keys: item key `gitRepository`.
- Sources `git.repositories` (`owner/name`), `git.branches`, `git.stashes` for a question after `repository`.
