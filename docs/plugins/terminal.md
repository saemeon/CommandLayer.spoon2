<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/terminal.js. -->

# Terminal

Opens folders and runs commands in the terminal app that you choose here: Terminal, WezTerm, kitty or Alacritty.

Version 0.2.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/terminal.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Terminal%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of Terminal, when it is the terminal you choose.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `terminal.application` | `"terminal"` | The terminal a folder opens in and a command runs in. |
| `terminal.shell` |  | The shell a command runs in, as a login shell; empty for $SHELL. |

## Changelog

- 0.2.0 (2027-01-02): A command that could not start says so to the command that ran it.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- `terminal.open` with `{ target }`, `terminal.run` with `{ cmd, target, keepOpen, title }`; without `target` the home folder; a `cmd` list whose program the login shell does not find gives an alert and no window.
