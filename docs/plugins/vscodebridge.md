<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# VS Code Bridge

Runs any VS Code command by its id, also with text you type. Needs the Command Layer extension in VS Code.

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/vscodebridge.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=VS%20Code%20Bridge%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).
- It needs the Command Layer extension in VS Code: Developer: Install Extension from Location…, in VS Code.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Find in Files for “…” | `vscodebridge.findInFiles` |
| Go to File “…” | `vscodebridge.quickOpen` |
| Run Command by Id… | `vscodebridge.runCommand` |
| Run Task by Name… | `vscodebridge.runTask` |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `vscodeBridge`.
- `vscodebridge.run` with `{ command, args }` (any VS Code command by id), `vscodebridge.findInFiles` and `vscodebridge.quickOpen` with `{ query }`, `vscodebridge.runTask`, `vscodebridge.runCommand`; off as shipped, needs the Command Layer extension in VS Code.

<!-- Written by hand up to here. -->
