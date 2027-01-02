<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# GitHub

Lists your GitHub repositories, pull requests and issues, and those of a repository you choose. Opens them in the browser and clones repositories. Sign in once with gh auth login.

[Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/github.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=GitHub%3A%20)

## Before you start

- It needs gh: `brew install gh`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Clone Repository… | `github.cloneRepository` |
| Open Issue… | `github.openIssue` |
| Open Pull Request… | `github.openPullRequest` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Your Issues |  | The open issues assigned to you. | `issues` |
| Your Pull Requests |  | The open pull requests you made. | `pullRequests` |
| Your Repositories |  | Your repositories on GitHub. | `repositories` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `github.limit` | `50` | The most repositories, issues or pull requests in one list. |

## What leaves this Mac

`gh` asks GitHub with your account.

## More like this

[Docker](docker.md) · [DuckDB](duckdb.md) · [Editor](editor.md) · [Git](git.md) · [Homebrew](brew.md) · [lazygit](lazygit.md) · [Processes](processes.md) · [SSH Hosts](ssh.md) · [Tasks](tasks.md) · [Terminal](terminal.md) · [tldr](tldr.md) · [uv](uv.md) · [VS Code](vscode.md) · [VS Code Bridge](vscodebridge.md) · [WezTerm](wezterm.md) · [Zellij](zellij.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `url`.
- Context keys: item key `githubRepository`.
- `github.openIssue`, `github.openPullRequest` with `{ repository }`, `github.cloneRepository` with a `url` or `tab` item; sources `github.myRepositories`, `github.myPullRequests`, `github.myIssues`.

<!-- Written by hand up to here. -->
