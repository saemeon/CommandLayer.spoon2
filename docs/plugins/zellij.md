<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Zellij

Lists the sessions of Zellij, which splits a terminal into panes and keeps them when you leave. Goes to a session or makes a new one, ends a running one (Kill) or removes one that has ended (Delete).

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/zellij.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Zellij%3A%20)

## Before you start

- It needs Zellij: `brew install zellij`.

<!-- Written by hand from here on. -->

**Zellij Sessions** lists your sessions of [Zellij](https://zellij.dev), with the running ones first and the newest of them on top. The second line says whether a terminal shows the session (Attached) or not (Detached). An exited session has ended, but Zellij can bring it back.

- Pick a session to go to it. If a pane of WezTerm shows it, the launcher goes to that pane. Otherwise it attaches in your [terminal](terminal.md).
- "New Session…" asks for a name. It is in the list **New** too.
- `cmd+k` has Kill Session for a running one and Delete Session for an exited one. Both ask first. What runs in a session ends when you kill it, and a deleted session cannot be brought back.

Zellij itself cannot bring back an exited session whose name starts with a dash.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Delete Session… | `zellij.deleteSession` |
| Go to Session… | `zellij.openSession` |
| Kill Session… | `zellij.killSession` |
| New Session… | `zellij.newSession` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Zellij Sessions |  | The sessions of Zellij, the running ones first. | `zellij` |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `zellijSession` (with `exited`).
- `zellij.openSession`, `zellij.killSession`, `zellij.deleteSession` with `{ session }` (an item or its name), `zellij.newSession` with `{ query }`.

<!-- Written by hand up to here. -->
