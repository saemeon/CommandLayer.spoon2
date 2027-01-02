<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# AppleScript

Runs AppleScripts. Each script that you name in the settings is a row in the launcher. Keys and other plugins can run one too. macOS's own osascript does the work.

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/applescript.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=AppleScript%3A%20)

<!-- Written by hand from here on. -->

Each script is a row in the launcher:

```json
"applescript.scripts": [
    { "title": "Say What I Copied", "script": "say ${clipboard}" }
]
```

<!-- Written by hand up to here. -->

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `applescript.scripts` |  | Your own scripts. `${key}` is a context key, and `${input:Which name}` asks you for a text; each is written as an AppleScript string. |

## More like this

[Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [URL Handler](urlhandler.md) · [Your Actions](actions.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `appleScript`.
- `applescript.run` with `{ script, title }`; resolves with what the script returned.

<!-- Written by hand up to here. -->
