<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Your Actions

Adds actions of your own for a text, a file or a link: open an address, run a command line or run a command. They come first when you press cmd+k on a row. One command puts them in the right-click menu of other apps, as a macOS Quick Action.

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/actions.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Your%20Actions%3A%20)

<!-- Written by hand from here on. -->

An action is offered for a text, a file or a link: with `cmd+k` on a row, and with `cmd+.` for what is in front.

```json
"actions.own": [
    { "title": "Open Ticket", "for": "text", "match": "[A-Z]+-[0-9]+", "open": "https://example.com/browse/${0}" },
    { "title": "Count Lines", "for": "file", "cmd": "wc -l ${path}" },
    { "title": "Save in the Web Archive", "for": "link", "open": "https://web.archive.org/save/${url}" }
]
```

- `${text}`, `${path}` and `${url}` are what the action is for. `${0}` is what `match` found, `${1}` its first group.
- Each action has one of `open` (an address or a file), `cmd` (a command line) and `command` (a command of the launcher, with its `args`).
- Without `for` it is offered for all three. `when` is a further [condition](../configuration.md#keys). `"output": "window"` shows all that `cmd` prints.
- "Add to the Right-Click Menu" adds an entry to the menus of other apps, which opens the list Context, with these actions first.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Add to the Right-Click Menu | `actions.addToRightClickMenu` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `actions.own` |  | Your own actions, each with one of open, cmd and command. `${text}`, `${path}` and `${url}` are what the action is for, `${0}` is what match found and `${1}` its first group. |

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [URL Handler](urlhandler.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `actions.run`, `actions.addToRightClickMenu`; the actions of `actions.own`, through the source `actions.own`.

<!-- Written by hand up to here. -->
