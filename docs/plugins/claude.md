<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Claude

Asks Claude what you type, or what AI asks about a selected text: the question opens in Claude's app, or in a terminal with Claude Code. Lists the running sessions of Claude Code and goes to one, or starts a new one in a folder.

[AI](../plugins/README.md#ai) · [Source](../../CommandLayer.spoon2/plugins/claude.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Claude%3A%20)

## Before you start

- It needs Claude Code or Claude's app: see claude.com/claude-code.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Ask… | `claude.ask` |
| Go to Session… | `claude.goToSession` |
| New Session… | `claude.newSession` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Claude Sessions |  | The running sessions of Claude Code: those that wait for you first, then those that are ready, then those that work. | `claude.sessions` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `claude.openIn` | `"app"` | Where a question opens. Without the app it is the terminal. |

## What leaves this Mac

Your question goes to Anthropic, through Claude's app or Claude Code.

## More like this

[AI](ai.md) · [ChatGPT](chatgpt.md) · [Do What I Say](fm.md) · [Gemini](gemini.md) · [Perplexity](perplexity.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `claudeSession` (with `path`, `app`).
- Context keys: `claudeDesktop`.
- `claude.goToSession` with `{ session }`, `claude.newSession` with `{ place }`, `claude.ask` with `{ query }`.

<!-- Written by hand up to here. -->
