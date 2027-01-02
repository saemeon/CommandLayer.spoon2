<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Terminal

Opens folders and runs commands in the terminal app that you choose here: Terminal, WezTerm, kitty or Alacritty.

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/terminal.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Terminal%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of Terminal, when it is the terminal you choose.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `terminal.application` | `"terminal"` | The terminal a folder opens in and a command runs in. |
| `terminal.shell` |  | The shell a command runs in, as a login shell; empty for $SHELL. |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `terminal.open` with `{ target }`, `terminal.run` with `{ cmd, target, keepOpen, title }`; without `target` the home folder; a `cmd` list whose program the login shell does not find gives an alert and no window.

<!-- Written by hand up to here. -->
