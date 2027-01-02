# Keys

The quickest way to give something a key: highlight it in the launcher, press `cmd+k` and pick `Set Keybinding…`. The settings window opens, and you add the key there. Its page Keybindings lists every key, with what it runs.

You can also write keys into `keybindings.json`. `Open Keyboard Shortcuts (JSON)` opens the file, and makes it if it is not there. Put your keys between `[` and `]`. These two entries open the launcher with `cmd+space` in place of `alt+space`:

```json
{ "key": "cmd+space", "command": "quickOpen", "global": true },
{ "key": "alt+space", "command": "-quickOpen" }
```

| Field | What it is |
|---|---|
| `key` | The key, such as `ctrl+alt+w`. The return key is `enter`. Alone it is for [one kind of row](#what-return-does) |
| `command` | The id of the command. The page Keybindings of the settings window shows it. A `-` before it takes a default key away |
| `args` | What the command needs to know, such as which list to open |
| `global` | `true`: the key works in every app. Without it, only while the launcher is open |
| `when` | A condition. The key runs the command only while it is true |

Spotlight also uses `cmd+space`. Switch off "Show Spotlight search" first, in System Settings, Keyboard, Keyboard Shortcuts.

An entry with a mistake, such as a field that is not in this table, is left out, and a message says what is wrong. `systemWide` of VS Code is called `global` here.

The launcher writes `keybindings.schema.json` beside the file. With it, an editor completes the commands and marks wrong fields. A list cannot name its schema, so name it in the `settings.json` of VS Code, with your own home folder:

```jsonc
"json.schemas": [
    { "fileMatch": ["**/commandlayer/**/keybindings.json"], "url": "/Users/you/.config/Hammerspoon2/commandlayer/keybindings.schema.json" }
]
```

If several entries have the same key, the last one whose condition is true runs. `Explain Key…` says which one that is, and why another does not run.

You can also set the key that opens the launcher in `init.js`, with `hotkeys: { enter: [["cmd"], "space"] }`. It replaces the default.

## A key for one list, or in one app

The first key opens the list of windows. The second opens your tabs, and only works in Safari:

```json
{ "key": "ctrl+alt+w", "command": "quickOpen", "args": { "picker": "windows" }, "global": true },
{ "key": "ctrl+alt+t", "command": "quickOpen", "args": { "picker": "tabs" }, "global": true, "when": "frontmostAppName == 'Safari'" }
```

A global key is taken from every app, also where its condition is false. It does nothing there, so choose one that no other app needs.

A condition compares [**context keys**](../use/how-it-works.md#the-parts): facts that the launcher knows, such as `frontmostAppName`, the name of the app in front. Other common ones are `frontmostAppID`, `viewItem` (the [kind](../use/how-it-works.md#the-parts) of the highlighted row, such as `app` or `file`) and `hasQuery` (something is typed). `Inspect Context Keys` lists them all with their value now. Conditions are written as in VS Code, with `==`, `!=`, `=~ /pattern/`, `<`, `>`, `in`, `!`, `&&`, `||` and parentheses. `===` and `!==` mean the same as `==` and `!=`.

## Keys in the open launcher

While the launcher is open, a key gives its command the highlighted row. If the row is of the right kind but cannot be used, such as `Hide` on an app that does not run, a message says so and nothing happens.

`shift+return` runs the highlighted row and keeps the launcher open, for example to zoom in several times. A row that opens an app still closes it, since the app comes to the front. Another key for the same:

```json
{ "key": "ctrl+enter", "command": "quickOpen.acceptInBackground" },
{ "key": "shift+enter", "command": "-quickOpen.acceptInBackground" }
```

### What return does

`return` runs what the row itself is made for, such as `Open` for a file. An entry with the key `enter` gives one kind of row another command. Here `return` shows a file in Finder, and opens a terminal in a project:

```json
{ "key": "enter", "command": "files.revealInFinder", "when": "viewItem == 'file'" },
{ "key": "enter", "command": "files.openInTerminal", "when": "viewItem == 'project'" }
```

The condition has to name the kind of row with `viewItem ==`, as `return` would else do the same on every row. It can ask for more, such as `viewItem == 'file' && activePicker == 'files.downloads'`. The line below the rows says what `return` does now. In a question `return` is still the answer, and under `cmd+k` it runs the command.

`cmd+return` is the [second action](../use/actions.md#the-second-action) of a row, and an entry for it is written the same way. It can also hold for every row. This one opens a terminal in a folder:

```json
{ "key": "cmd+enter", "command": "files.openInTerminal", "when": "viewItem == 'folder'" }
```

### The first ten rows

`cmd+1` to `cmd+9`, and `cmd+0`, pick one of the first ten rows, counted from the top of the list. The rows show these keys; `"quickOpen.showRowKeys": false` hides them. To give one of them another use, bind it in your file. This lists files with `cmd+0`:

```json
{ "key": "cmd+0", "command": "quickOpen", "args": { "picker": "files" } }
```

### Keys of the search field

Most keys that edit your text, such as `delete`, stay with the search field. Four can also have a command, which they run only when the field has no use for them:

| Key | Runs its command |
|---|---|
| `space`, `backspace` | In the empty field |
| `right` | With the cursor at the end of the text |
| `left` | With the cursor at the start of the text |

This lists files with a space, as Alfred does:

```json
{ "key": "space", "command": "quickOpen", "args": { "picker": "files" }, "when": "activePicker == 'root'" }
```

This goes back with `backspace`, as Raycast does, but not from the first list, as that would close the launcher:

```json
{ "key": "backspace", "command": "quickOpen.back", "when": "activePicker != 'root'" }
```

These four need [the permission to control other apps](../start/install.md#permissions). They cannot have `"global": true`. If grey letters follow your text, the right arrow adds them, as `tab` does. To get it back for the text only, write `{ "key": "right", "command": "-quickOpen.showActions" }`.

`quickOpen.acceptWithoutHistory` runs the row without remembering that you used it. It has no key by default.

## A modifier as a key

`shift shift` is shift tapped twice, as in VS Code, and `rightcmd` is one tap of the right command key. The names are `shift`, `ctrl`, `alt` and `cmd`, with `left` or `right` before them for one side:

```json
{ "key": "shift shift", "command": "quickOpen", "global": true },
{ "key": "rightcmd", "command": "quickOpen", "args": { "picker": "windows" }, "global": true }
```

The command runs when you let go, and only if you pressed nothing else in between, so `cmd+c` still copies. A tap is shorter than 0.3 seconds, and so is the time between two taps. In a password field, where macOS protects what you type, a tap does nothing.

macOS has no key of this kind. So while `keybindings.json` has such a key, macOS tells Hammerspoon of every key press and click, and Hammerspoon needs [the permission to control other apps](../start/install.md#permissions). The launcher looks only at the modifiers, and stores nothing.

## Several commands with one key

`runCommands` runs several commands, one after the other, until one fails:

```json
{ "key": "ctrl+alt+l", "command": "runCommands", "args": { "commands": ["media.playPause", "system.lockScreen"] }, "global": true }
```

The launcher's own keys, such as `quickOpen.accept` and `quickOpen.back`, cannot be steps. A message says so, and the rest does not run.

The next command gets what the one before it made. This key makes the picture selected in Finder smaller and sends the new one with AirDrop:

```json
{ "key": "ctrl+alt+r", "global": true, "when": "frontmostAppID == 'com.apple.finder'", "command": "runCommands", "args": { "commands": [
    { "command": "sips.resize", "args": { "size": 1280 } },
    "share.airdrop"
] } }
```

Resize, Convert and Rotate Image and Compress give their new file. Other commands hand nothing on; the next one then takes what is in front. If a picture could not be changed, nothing is sent.

## A key for the open document

This key copies the path of the file in the window in front, and in Finder the paths of what is selected:

```json
{ "key": "ctrl+alt+p", "command": "files.copyPath", "global": true }
```

`files.revealInFinder`, `files.quickLook`, `files.copy`, `files.openInEditor`, `files.openInTerminal` and `system.openWith` work the same way. Without [an open document](https://saemeon.github.io/CommandLayer.spoon2/plugin-context.html#the-open-document) they ask for a file.

## Key sequences

A key in `keybindings.json` can be followed by single letters or digits, without modifiers. It needs `"global": true`. After the first key, tiles show the keys that can follow. They need the Spoon [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html):

```json
{ "key": "ctrl+alt+k h", "command": "workbench.showHome", "global": true },
{ "key": "ctrl+alt+k m p", "command": "media.playPause", "global": true },
{ "key": "ctrl+alt+k m n", "command": "media.nextTrack", "global": true },
{ "key": "ctrl+alt+k r", "command": "quickOpen", "args": { "query": "<" }, "global": true }
```

The tiles appear after 0.2 seconds (`quickOpen.guideDelay`); the keys work before that. A group of keys gets a name in `settings.json`:

```json
"quickOpen.keyGroups": { "ctrl+alt+k m": { "title": "Media", "icon": { "symbol": "play" } } }
```

An arrow marks a tile that opens another list, and a pin marks one that keeps the tiles open.
