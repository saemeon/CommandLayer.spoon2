<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# uv

Lists the Python tools and Python versions that uv has installed, to upgrade or remove them, and the packages in the environment of a project. uv does the work, in the terminal.

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/uv.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=uv%3A%20)

## Before you start

- It needs uv: `brew install uv`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Install Tool… | `uv.installTool` |
| Show Python Packages… | `uv.showPackages` |
| Uninstall Python… | `uv.uninstallPython` |
| Uninstall Tool… | `uv.uninstallTool` |
| Upgrade All Tools | `uv.upgradeAllTools` |
| Upgrade Tool… | `uv.upgradeTool` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| uv |  | The Python tools and Python versions that uv has installed. | `uv` |

## What leaves this Mac

uv downloads Python and packages from their servers.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `uvTool`, `uvPython`, `pythonPackage`.
- `uv.upgradeTool`, `uv.uninstallTool` with `{ tool }`, `uv.upgradeAllTools`, `uv.installTool`, `uv.uninstallPython`, `uv.showPackages` with `{ place }` (a project, a folder or a Python).

<!-- Written by hand up to here. -->
