# Keys

An entry of `keybindings.json` is `{ "key", "command", "args", "when" }`. An entry whose command starts with `-` removes a default key; with a `when`, only a key with that same condition. With `"global": true` the key works everywhere, without it only while the launcher is open. When several entries have the same key, the last one whose condition holds runs. The settings window shows the id of each command under Keybindings.

`when` is a condition over context keys, written as in VS Code: `==`, `!=`, `=~ /pattern/`, `<`, `>`, `in`, `!`, `&&`, `||` and parentheses. Common keys are `frontmostAppName`, `frontmostAppID`, `viewItem` (the kind of the row) and `hasQuery`.

Another key for the launcher:

```json
{ "key": "cmd+space", "command": "quickOpen", "global": true },
{ "key": "alt+space", "command": "-quickOpen" }
```

`shift+return` runs the highlighted row and keeps the launcher open, for example to zoom in several times. Another key for it:

```json
{ "key": "ctrl+enter", "command": "quickOpen.acceptInBackground" },
{ "key": "shift+enter", "command": "-quickOpen.acceptInBackground" }
```

`quickOpen.acceptWithoutHistory` runs the row and keeps nothing of it. It has no key at first.

A row that opens an app still closes the launcher, since the app comes to the front.

## A modifier as a key

`shift shift` is shift tapped twice, as in VS Code, and `rightcmd` is one tap of the right command key. The names are `shift`, `ctrl`, `alt` and `cmd`, with `left` or `right` before them for one side:

```json
{ "key": "shift shift", "command": "quickOpen", "global": true },
{ "key": "rightcmd", "command": "quickOpen", "args": { "picker": "windows" }, "global": true }
```

It runs when you let go, and only if you pressed nothing else meanwhile, so `cmd+c` still copies. A tap is shorter than 0.3 seconds, and so is the time between two. macOS has no hotkey for this. So while `keybindings.json` has such a key, Hammerspoon is told of every key press and click, and has to be allowed to control other apps. The launcher looks only at the modifiers, changes nothing and keeps nothing. A tap does nothing while Secure Input is on, as in a password field.

A key given as `hotkeys: { enter: [["cmd"], "space"] }` in `init.js` works too and replaces the default.

A key that opens one list, and a key that works in one app only:

```json
{ "key": "ctrl+alt+w", "command": "quickOpen", "args": { "picker": "windows" }, "global": true },
{ "key": "ctrl+alt+t", "command": "quickOpen", "args": { "picker": "tabs" }, "global": true, "when": "frontmostAppName == 'Safari'" }
```

The launcher takes a key with `"global": true` in every app. Where its condition is false, the key does nothing, so choose one that no other app needs.

While the launcher is open, a key gives its command the highlighted row. If the row is of the right kind but cannot be used, such as Hide on an app that does not run, you read so and nothing happens.

## Several commands with one key

`runCommands` runs several commands, one after the other, until one fails:

```json
{ "key": "ctrl+alt+l", "command": "runCommands", "args": { "commands": ["media.playPause", "system.lockScreen"] }, "global": true }
```

The launcher's own keys, such as `quickOpen.accept` and `quickOpen.back`, cannot be steps: you read so, and the rest does not run.

What one command makes, the next one gets. This key makes the picture selected in Finder smaller and sends the new one with AirDrop:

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

A key in `keybindings.json` can be followed by letters or digits. It needs `"global": true`. After the first key, tiles show the keys that can follow. They need the Spoon [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html):

```json
{ "key": "ctrl+alt+k h", "command": "workbench.showHome", "global": true },
{ "key": "ctrl+alt+k m p", "command": "media.playPause", "global": true },
{ "key": "ctrl+alt+k m n", "command": "media.nextTrack", "global": true },
{ "key": "ctrl+alt+k r", "command": "quickOpen", "args": { "query": "recent " }, "global": true }
```

The tiles appear after 0.2 seconds (`quickOpen.guideDelay`); the keys work before that. A group of keys gets a name in `settings.json`:

```json
"quickOpen.keyGroups": { "ctrl+alt+k m": { "title": "Media", "icon": { "symbol": "play" } } }
```

An arrow marks a tile that opens another list, and a pin marks one that keeps the tiles open.
