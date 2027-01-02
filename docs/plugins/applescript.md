<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/applescript.js. -->

# AppleScript

Runs AppleScripts. Each script that you name in the settings is a row in the launcher. Keys and other plugins can run one too. macOS's own osascript does the work.

Version 0.1.0 · changed 2027-01-02

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/applescript.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=AppleScript%3A%20)

Each script is a row in the launcher:

```json
"applescript.scripts": [
    { "title": "Say What I Copied", "script": "say ${clipboard}" }
]
```

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `applescript.scripts` |  | Your own scripts. `${key}` is a context key, and `${input:Which name}` asks you for a text; each is written as an AppleScript string. |

## More like this

[Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [URL Handler](urlhandler.md) · [Your Actions](actions.md)

## For keys and plugins of your own

- Kinds of rows: `appleScript`.
- `applescript.run` with `{ script, title }`; resolves with what the script returned.
