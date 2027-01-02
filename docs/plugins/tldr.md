<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/tldr.js. -->

# tldr

Shows short examples for a command line tool, such as tar or git commit, and copies or pastes the one you pick. The program tealdeer keeps the pages on this Mac.

Version 0.1.0 · changed 2027-01-02

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/tldr.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=tldr%3A%20)

## Before you start

- It needs tealdeer: `brew install tealdeer`.
- Allow [Control of Other Apps](../using.md#permissions) to paste.

## Commands

| Command | Id |
| --- | --- |
| Copy Example… | `tldr.copyExample` |
| Paste Example into the App in Front… | `tldr.pasteExample` |
| Update the Pages | `tldr.update` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| tldr |  | Command line tools, each with short examples to copy. | `tldr` |

## What leaves this Mac

Nothing but a request to download the pages when you update them.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [GitHub](github.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

## For keys and plugins of your own

- Kinds of rows: `tldrPage`.
- `tldr.copyExample`, `tldr.pasteExample` with `{ page, example }`, `tldr.update`.
