<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Processes

Lists the running processes, the busiest first, and keeps the list up to date. Quits a process or forces it to quit. A second list shows which program listens on which port.

[Developer Tools](../plugins/README.md#developer-tools), [The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/processes.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Processes%3A%20)

<!-- Written by hand from here on. -->

**Ports** lists the ports that your programs listen on. Pick one to quit its program or to open it in the browser.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Force Quit | `processes.forceQuit` |
| Open in Browser | `processes.openPort` |
| Quit | `processes.quit` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Ports |  | The ports that your programs listen on, to see which program holds one and to end it. Those of other users are missing. | `processes.ports` |
| Processes |  | The running processes, busiest first, to look at or to end. | `processes` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `processes.limit` | `50` | At most this many processes, the busiest. |
| `processes.refreshSeconds` | `2` | Seconds between two reads while the processes are shown. |

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `process` (with `pid`, and `port` in the list of ports).
- `processes.quit`, `processes.forceQuit` with `{ process }`.

<!-- Written by hand up to here. -->
