<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Raycast

Runs the Raycast commands that you list in the settings, and the script commands in your folders.

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/raycast.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Raycast%3A%20)

## Before you start

- It needs Raycast: `brew install --cask raycast`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `raycast.commands` | a list | Raycast's deeplinks. Raycast gives a command's url with cmd+k, Copy Deeplink. |
| `raycast.scriptDirectories` |  | The folders of script commands added in Raycast's own settings. Each script is a row that Raycast runs. |

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [URL Handler](urlhandler.md) · [Your Actions](actions.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `raycastCommand`.
- Context keys: `raycastInstalled`.
- `raycast.open` with `{ target, title, fallbackText }`; rows from `raycast.commands` and `raycast.scriptDirectories`.

<!-- Written by hand up to here. -->
