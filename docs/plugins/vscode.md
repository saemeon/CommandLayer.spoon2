<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/vscode.js. -->

# VS Code

Opens files, folders and settings in VS Code from any app. While VS Code is in front, it also runs its commands, such as Command Palette, Go to File and New Terminal.

Version 0.2.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/vscode.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=VS%20Code%3A%20)

## Before you start

- It needs VS Code: `brew install --cask visual-studio-code`.
- Allow [Control of Other Apps](../using.md#permissions) to pick menu items of VS Code.

## Commands

| Command | Id |
| --- | --- |
| Clone Repository… | `vscode.cloneRepository` |
| Command Palette… | `vscode.commandPalette` |
| Extensions | `vscode.extensions` |
| Go to File… | `vscode.goToFile` |
| New Terminal | `vscode.newTerminal` |
| Open File at Line… | `vscode.openAtLine` |
| Open in VS Code | `vscode.open` |
| Open in VS Code (New Window) | `vscode.openInNewWindow` |
| Open Setting… | `vscode.openSetting` |
| Show Task Menu… | `vscode.runTask` |
| Source Control | `vscode.sourceControl` |
| Split Editor | `vscode.splitEditor` |
| Toggle Sidebar | `vscode.toggleSidebar` |
| Toggle Terminal | `vscode.toggleTerminal` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `vscode.showCloneRepository` | `false` | Show "Clone Repository…", which clones with VS Code. Git's "Clone…" does it without. |

## Changelog

- 0.2.0 (2027-01-02): "Show Task Menu…" is the name of the command that opens VS Code's own list of tasks.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- Context keys: `vscodeInstalled`.
- Ten commands while VS Code is in front and four from any app, such as `vscode.goToFile`, `vscode.open` with `{ target }`, `vscode.openAtLine` with `{ target, line }`.
