<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Shortcuts

Lists the shortcuts of Apple's Shortcuts app and runs the one you pick. Starts a Focus of macOS for a time, through a shortcut that you make and whose name starts with Focus, such as Focus Work.

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/shortcuts.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Shortcuts%3A%20)

<!-- Written by hand from here on. -->

## Start a Focus

macOS lets no other program switch a Focus, but a shortcut of yours in Apple's **Shortcuts** can. "Start Focus…" runs it, and tells it when the Focus ends. Make one shortcut for each Focus:

1. Open Shortcuts and press `+`. Name the shortcut `Focus` and a word of yours, such as `Focus Work`.
2. Add the action **Set Focus**. Choose the Focus, and change it from Off to **On**.
3. Change "until Turned Off" to until **Time**. Control-click the time, and choose Insert Variable, then **Shortcut Input**.
4. Run it once with "Start Focus…", and allow what macOS asks.

"Start Focus…" lists the shortcuts whose names start with `Focus`, and asks for how long: `45` is minutes, and `2h`, `1h 30m` and `1:30` work too. A key can name both:

```json
{ "key": "ctrl+alt+w", "global": true, "command": "shortcuts.startFocus", "args": { "focus": "Work", "length": 60 } }
```

To end a Focus early, make a shortcut "End Focus Work" with the action Set Focus and **Off**. It needs no input, and neither does one that leaves the Focus on until you turn it off. Every shortcut is in the first list under its name. For a key, take `cmd+k`, "Set Keybinding…".

By voice, say "start focus", then pick. To say the name of a shortcut, such as "shortcut end focus work", add `"shortcut": "shortcuts"` to `voice.lists`, beside [the words that are there](voice.md).

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Run |  | `shortcuts.run` |
| Start Focus… | Runs your shortcut for a Focus, for as long as you say. | `shortcuts.startFocus` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Shortcuts |  | The shortcuts of Apple's Shortcuts app. | `shortcuts` |

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [URL Handler](urlhandler.md) · [Your Actions](actions.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `shortcut`.
- `shortcuts.run` with `{ shortcut }` (a name or a row), `shortcuts.startFocus` with `{ focus, length }` (a shortcut named `Focus …`, which gets the end as text on its input, such as `2027-01-31 09:05`), the source `shortcuts.focuses`.

<!-- Written by hand up to here. -->
