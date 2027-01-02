<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Todoist

Lists your tasks of today and those that are overdue, and completes or opens them. Adds a task from a text with its date, project and priority, such as “Pay the rent tomorrow #Home p1”. It uses your Todoist account, with a token that you make there.

[Answers and Dates](../plugins/README.md#answers-and-dates), [Work with Others](../plugins/README.md#work-with-others) · [Source](../../CommandLayer.spoon2/plugins/todoist.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Todoist%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).

<!-- Written by hand from here on. -->

## Your token

The token is in Todoist's settings, under [Integrations](https://app.todoist.com/app/settings/integrations).

Enter it with "Set Token…". It is kept in the [Keychain](../configuration.md#keys-and-tokens).

## Use it

- **Todoist** lists what is overdue and what is due today, with its project. Pick a task to open it, or press `cmd+k` and pick Complete. A task that repeats goes to its next date.
- "Todoist: Add Task…" takes a text as Todoist's own quick add does: `Pay the rent tomorrow #Home p1`.
- `"todoist.openIn": "app"` opens tasks in Todoist's app.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Add Task… | `todoist.addTask` |
| Complete | `todoist.complete` |
| Open in Todoist | `todoist.open` |
| Remove Token | `todoist.removeToken` |
| Set Token… | `todoist.setToken` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Todoist |  | Your tasks of today and those that are overdue. | `todoist` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `todoist.openIn` | `"browser"` | Where a task opens. |
| `todoist.token` |  | Your API token. It is in Todoist's settings, under Integrations: app.todoist.com/app/settings/integrations. It is kept in the macOS Keychain; enter it with the command "Set Token…". |

## What leaves this Mac

Your token and the tasks that you add go to Todoist.

## More like this

[Calculator](calculator.md) · [Calendar](calendar.md) · [Colors](colors.md) · [Dates and Times](dates.md) · [Units and Currencies](units.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `todoistTask`.
- `todoist.open`, `todoist.complete` with `{ task }`, `todoist.addTask` with `{ query }`; the source `todoist.tasks`; off as shipped. `lib/account.js` sends its requests: `curl` gets the token in its input, and a failure is a text for the person.

<!-- Written by hand up to here. -->
