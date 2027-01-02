<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/docker.js. -->

# Docker

Lists your Docker containers, the running ones first. Starts, stops and removes one, shows its logs, opens a shell in it or its page in the browser.

Version 0.1.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/docker.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Docker%3A%20)

## Before you start

- It needs docker: `brew install --cask orbstack, or Docker Desktop`.

## How to use it

**Docker Containers** lists your containers, the running ones first. Pick one to start, stop or restart it, to read its logs or to open a shell in it. The logs and the shell open in your [terminal](terminal.md). One with a published port can also be opened in the browser. Remove asks first, and is there only for a stopped container.

It works with OrbStack, Docker Desktop and any other app that brings the `docker` command. That app has to run.

## Commands

| Command | Id |
| --- | --- |
| Copy ID | `docker.copyId` |
| Open a Shell | `docker.openShell` |
| Open in Browser | `docker.openInBrowser` |
| Remove… | `docker.remove` |
| Restart | `docker.restart` |
| Show Logs | `docker.showLogs` |
| Start | `docker.start` |
| Stop | `docker.stop` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Docker Containers |  | Docker's containers, the running ones first, to start, stop or look into. | `docker` |

## More like this

[DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- Kinds of rows: `container` (with `state`, `addresses`).
- `docker.start`, `docker.stop`, `docker.restart`, `docker.remove`, `docker.showLogs`, `docker.openShell`, `docker.openInBrowser`, `docker.copyId` with `{ container }`; on a row only, not in the palette.
