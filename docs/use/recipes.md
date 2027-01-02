# Recipes

Each recipe reaches one goal: copy the entries, and change the names and keys to yours. An entry for `keybindings.json` or `tasks.json` goes between `[` and `]`, and a setting goes into `settings.json`. Separate it from its neighbours with a comma.

The commands `Open Keyboard Shortcuts (JSON)`, `Open User Tasks` and `Open Settings (JSON)` open these files, and make them if they are not there. The launcher reads them again when you save. If nothing happens, `Show Problems` lists the mistakes.

## Open all your work apps with one key

In `tasks.json`:

```jsonc
{ "label": "Open Work Apps", "type": "shell", "command": "open -a Mail; open -a Calendar; open -a 'Visual Studio Code'", "presentation": { "reveal": "never" } }
```

In `keybindings.json`:

```json
{ "key": "ctrl+alt+o", "command": "tasks.openWorkApps", "global": true }
```

The key opens the three apps, or brings them to the front. A name with a space needs the single quotes. `Open Work Apps` is now also a command in the launcher. The id after `tasks.` comes from the label, so if you change one, change the other.

## Show and hide an app with the same key

In `keybindings.json`:

```json
{ "key": "ctrl+alt+m", "command": "apps.toggle", "args": { "app": { "kind": "app", "id": "com.apple.mail", "label": "Mail" } }, "global": true }
```

The key opens Mail or brings it to the front, and hides it if it is in front. `osascript -e 'id of app "Safari"'` in a terminal prints the `id` of another app.

## Move windows with single letters

In `settings.json`:

```json
"pickers": { "windows.controls": { "presenter": "keyPanel" } }
```

In `keybindings.json`:

```json
{ "key": "ctrl+alt+w", "command": "windows.showControls", "global": true }
```

The key shows a tile for each place, and a letter moves the window in front there: `s` to the left half, `f` to the right half, `m` over the whole screen. The tiles need the Spoon [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html). Without it, leave out the setting: the same key then opens a list. Moving windows needs [the permission to control other apps](../start/install.md#permissions).

## Join the next meeting with one key

In `keybindings.json`:

```json
{ "key": "ctrl+alt+j", "command": "calendar.joinNext", "global": true }
```

The key opens the video call whose start is nearest, up to 15 minutes ahead. The launcher needs [the permission to read your calendars](../start/install.md#permissions).

## Get the Mac ready for a talk

In `keybindings.json`:

```json
{ "key": "ctrl+alt+t", "command": "runCommands", "args": { "commands": ["keepawake.on", { "command": "audio.setVolume", "args": { "percent": "0" } }] }, "global": true }
```

The Mac no longer goes to sleep, and its sound is off. `Keep Awake: Allow Sleep` ends the first. Add more commands to the list in the same way. The page [All commands](https://saemeon.github.io/CommandLayer.spoon2/commands.html) has their ids.

## Search a website from the first list

In `settings.json`:

```json
"quicklinks.links": [
    { "title": "Search Wikipedia", "url": "https://en.wikipedia.org/w/index.php?search=${query}", "prefix": "wiki " },
    { "title": "Search GitHub", "url": "https://github.com/search?q=${query}", "prefix": "gh " }
]
```

Type `wiki ada lovelace` and press `return`. Your browser opens the search. This list takes the place of the shipped links, so copy those that you want to keep from [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html).

## Open a ticket from its number in any text

In `tasks.json`:

```jsonc
{ "label": "Open Ticket", "type": "open", "command": "https://example.com/browse/${0}", "match": "[A-Z]+-[0-9]+" }
```

In `keybindings.json`:

```json
{ "key": "ctrl+alt+i", "command": "tasks.openTicket", "global": true }
```

Select a text such as `see ABC-123` in any app and press the key. It opens `https://example.com/browse/ABC-123`. `match` is a regular expression for your numbers, and `${0}` is what it found. To read a selected text, the launcher needs [the permission to control other apps](../start/install.md#permissions).

## Paste without the formatting

In `keybindings.json`:

```json
{ "key": "ctrl+alt+cmd+v", "command": "text.pastePlain", "global": true }
```

The key pastes what you copied as plain text, in the font of the place where you paste it. The clipboard then holds the plain text too. Pasting needs [the permission to control other apps](../start/install.md#permissions).

## Write down a thought from any app

In `keybindings.json`:

```json
{ "key": "ctrl+alt+n", "command": "notes.newNote", "global": true }
```

The key asks what to write down, makes a note in Apple Notes and shows it. With Obsidian, write `obsidian.appendToDailyNote` in place of `notes.newNote`: the text then goes to the end of your daily note.

## Translate the selected text

In `settings.json`:

```json
"translate.languages": ["en", "fr"]
```

In `keybindings.json`:

```json
{ "key": "ctrl+alt+g", "command": "translate.text", "global": true }
```

The key shows the selected text in English, or in French if it is English, and copies the translation. macOS translates on this Mac. Download the languages first: System Settings, General, Language & Region, Translation Languages. To read a selected text, the launcher needs [the permission to control other apps](../start/install.md#permissions).
