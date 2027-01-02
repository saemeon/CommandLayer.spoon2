<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/wezterm.js. -->

# WezTerm

Lists the open panes of the terminal app WezTerm and goes to the one you pick. Asks WezTerm's command line tool.

Version 0.1.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/wezterm.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=WezTerm%3A%20)

## Before you start

- It needs WezTerm: `brew install --cask wezterm`.

## Commands

| Command | Id |
| --- | --- |
| Focus Pane | `wezterm.focusPane` |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- Kinds of rows: `weztermPane`.
- `wezterm.focusPane` with `{ pane }` (an item or its number), `wezterm.focusTerminal` with `{ terminals }` (device paths such as `/dev/ttys003`), which answers whether a pane has one; no rows and no process while WezTerm is not running.
