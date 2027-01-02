<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Tasks

Runs tasks in the terminal: your own, from the file tasks.json beside settings.json, and those of a project, from its .vscode/tasks.json. The files have the same form as in VS Code. It asks before it runs a project's file that is new or has changed.

[Developer Tools](../plugins/README.md#developer-tools), [Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/tasks.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Tasks%3A%20)

<!-- Written by hand from here on. -->

"Run Task…", in the actions of a project, lists the tasks in its `.vscode/tasks.json`. The first time, it asks whether you trust the file, and again when the file has changed.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Open User Tasks | `tasks.openUserTasks` |
| Run Task | `tasks.runTask` |
| Run Task… | `tasks.runProjectTask` |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `task`.
- `tasks.runTask` with `{ task }` (an item or its label), `tasks.runProjectTask` with `{ project, task }`, `tasks.openUserTasks`; the shell and process tasks of `tasks.json` in the person's folder, run through `terminal.run`.

<!-- Written by hand up to here. -->
