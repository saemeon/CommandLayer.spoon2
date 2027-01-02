# Configuration

- [Settings window](#settings-window): [keys and tokens](#keys-and-tokens)
- [Files](#files)
- [Several Macs](#several-macs)
- [Plugins and the apps they use](#plugins-and-the-apps-they-use)
- [Keys](#keys): [a modifier as a key](#a-modifier-as-a-key), [several commands with one key](#several-commands-with-one-key), [a key for the open document](#a-key-for-the-open-document), [key sequences](#key-sequences)
- [Lists and their order](#lists-and-their-order): [a prefix of your own](#a-prefix-of-your-own), [lists of commands](#lists-of-commands), [a grid](#a-grid), [home](#home)
- [Search and ranking](#search-and-ranking)
- [Aliases, favorites and fallbacks](#aliases-favorites-and-fallbacks)
- [Look](#look): [opening](#opening), [your own colours](#your-own-colours), [preview](#preview)
- [Your own entries](#your-own-entries): [placeholders](#placeholders)
- [What a command requires](#what-a-command-requires)
- [Other Spoons](#other-spoons)

This page is about the launcher as a whole. The settings of a plugin, with examples, are on [its own page](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), and those of the launcher are in [Settings of the launcher](https://saemeon.github.io/CommandLayer.spoon2/reference.html).

## Settings window

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](../assets/settings.png)

"Open Settings", in the launcher or the menu bar, opens it.

The window belongs to Hammerspoon, so it is under Hammerspoon's icon in the Dock. A click on that icon opens Hammerspoon's console. To open these settings instead, choose "Call hs.onRelaunch" for "When launched while running" in Hammerspoon's own settings, on the page Advanced.

| Page | What is on it |
|---|---|
| Changed | Everything you have changed |
| General, Search, Appearance | The settings of the launcher itself. Search also has the aliases, the favorites and whether the first list offers fallbacks. General lists the keys you start with |
| Voice | Everything on [voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html): its switch, settings and keys. The plugin Voice has the same page. Here only while VoiceInput is loaded |
| Keybindings | Every key, with what it runs and when it works. Click a row to add or remove its keys. The settings for key sequences are folded on top |
| Lists | For each list: its keys, sources, prefix, order and what comes first. New lists are made here. The lists of a plugin that is off are not shown |
| Plugins | For each plugin, under its topic: what it needs and which permissions, its switch, its settings, its lists and its commands. A command has an alias, its keybindings and a switch, and so has each app on the page Applications |
| About | The version, and links to the changelog, the code and the documentation |

- The search covers settings, keys, lists and plugins. A blue bar marks what you changed; Reset puts the default back.
- "Set Keybinding…", in the actions of a row (`cmd+k`), opens the window at that row. "Configure Command" and "Configure Plugin" open it at a command and at its plugin.
- An entry of a list, such as a link or a shell command, is one row. Click it to edit it.
- The pages of the plugins [Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) and [Snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) show your entries as rows too, and write into their files.
- A mistake in your files is counted at the top and shown at its setting. One in `<command>.requires` is only in the list of problems, as these settings have no field in the window yet.

The window has no settings of its own. It reads what the launcher and the plugins declare, shows what your files say, and writes your change into them:

- Only the changed value is written. Your comments, order and layout stay. A value set back to its default is taken out.
- A file with a mistake is not written. The window says so until the mistake is solved.
- You can edit the files by hand at any time; the window shows it.

Your own plugins get a page too. See [Settings of a plugin](writing-plugins.md#settings-of-a-plugin).

### Keys and tokens

Some plugins need a token or a key of an account, such as [Todoist, Notion, Linear and Slack](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#work-with-others). "Set Token…" asks for it in a dialog that hides it, and "Remove Token" takes it away. In the window these are the buttons Set… and Remove on the page of the plugin. The window shows only whether there is one.

It is kept in macOS's Keychain and never in `settings.json`; one that you write there is shown as a mistake. Every Spoon and every plugin that you load can read what Hammerspoon keeps in the Keychain, so load only those that you trust. Other apps cannot read it.

## Files

The files are in `~/.config/Hammerspoon2/commandlayer/`, or in the folder set as `userDir`:

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    config: { userDir: "~/dotfiles/commandlayer" },
    start: true,
})
```

- `settings.json`: settings as in VS Code, for example `"quickOpen.iconTheme": "codicons"`. `"$schema": "./settings.schema.json"` turns on completion in an editor.
- `keybindings.json`: a list of keys.
- `tasks.json`: [your own tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), in VS Code's format. "Open User Tasks" makes and opens it. Each task is a command.
- `snippets/`: [your snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html), in VS Code's format.
- `sites/*.jsonc`: commands for one web page, `{ "name", "match", "commands": [{ "title", "keys" or "js" }] }`; `match` is a regular expression on the URL. `js` works in Chromium browsers only: switch on View, Developer, Allow JavaScript from Apple Events there first.
- `templates/`: files to [start a new file from](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#settings-for-new-files).
- `profiles/`: [more sets](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) of settings, keys, tasks and snippets, such as one for work, as in VS Code. "New Profile…" makes one.
- `plugins/`: your own plugins, one file each. A small one can also be [in your `init.js`](writing-plugins.md#in-your-initjs).

The launcher reloads the files when they are saved and shows mistakes in one alert. A wrong value is left out, and the rest counts. A file that cannot be read, for example because of a missing comma, does not count at all until you correct it: all settings are the defaults, or your own keys are gone and the default ones are back. "Show Problems" lists every mistake. A change to a plugin needs a reload of Hammerspoon.

## Several Macs

The [files](#files) can lie in a repository of your dotfiles, so that every Mac has the same launcher. Set `userDir` to the folder there, or make the usual folder a link to it. With a link for each single file the launcher does not notice when `git pull` changes one: run "Command Layer: Reload" then.

| Goes with the files | Stays on each Mac |
|---|---|
| `settings.json`, with your links, favorites and aliases | `state.json`: the rows you used and the texts you typed |
| `keybindings.json` | `arrangements.json`: saved [window arrangements](https://saemeon.github.io/CommandLayer.spoon2/plugin-windows.html#all-windows-at-once), which name the displays of this Mac and the titles of its windows |
| `tasks.json`, `snippets/`, `profiles/`, `sites/`, `templates/` and `plugins/` | `settings.schema.json` and `tasks.schema.json`: the launcher writes them anew when it loads |
| | Which [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) is active |
| | [Keys and tokens](#keys-and-tokens), in the Keychain. Set them on each Mac |
| | The [permissions](using.md#permissions) of macOS, the right-click menu, and the folders whose tasks you allowed |

The launcher writes the files at the right into the same folder, so name them in `.gitignore`:

```
state.json
arrangements.json
settings.schema.json
tasks.schema.json
```

The programs that plugins call, and other Spoons, have to be on each Mac too. A favorite or a key for a file or a folder holds its full path, so it works only where that path exists.

**A setting that differs by Mac.** Make a [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) for that Mac. For one setting only, a small plugin in `plugins/` can give another default. This one, saved as `plugins/mac.js`, does so on a Mac with the file `~/.work-mac`, which you make there and keep out of the repository:

```js
module.exports = (cl) => ({
    name: "mac",
    configurationDefaults: cl.host.fs.exists("~/.work-mac") ? { "quickOpen.screen": "mouse" } : {},
})
```

A value in `settings.json` wins over this default, so leave the setting out there.

**A key that differs by Mac.** The context key `hostName` is the name of the Mac in its Sharing settings, and works in every [`when`](#keys), such as `"when": "hostName == 'Work Mac'"`. The name is read when it is first needed, so a key with `"global": true` does nothing the first time you press it after a reload.

## Plugins and the apps they use

A plugin is switched on or off in the settings window, or in `settings.json` with its name:

```json
"slack.enabled": true,
"editor.application": "cursor",
"terminal.application": "wezterm",
"browser.application": "org.mozilla.firefox",
"browser.searchUrl": "https://www.google.com/search?q=%s"
```

- `editor.application`: the editor that opens files and folders: `code`, `cursor`, `zed` or `subl`. `auto` (default) takes the first one installed.
- `terminal.application`: the terminal that runs commands: `terminal` (default), `wezterm`, `kitty` or `alacritty`.
- `browser.application`: the bundle id of the browser that opens addresses. Empty, it is your default browser.
- `browser.searchUrl`: where "Search the Web" goes. `%s` is your text.

The names of the plugins are on the page [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html).

## Keys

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

### A modifier as a key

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

### Several commands with one key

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

### A key for the open document

This key copies the path of the file in the window in front, and in Finder the paths of what is selected:

```json
{ "key": "ctrl+alt+p", "command": "files.copyPath", "global": true }
```

`files.revealInFinder`, `files.quickLook`, `files.copy`, `files.openInEditor`, `files.openInTerminal` and `system.openWith` work the same way. Without [an open document](https://saemeon.github.io/CommandLayer.spoon2/plugin-context.html#the-open-document) they ask for a file.

### Key sequences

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

## Lists and their order

A list has a name, and can have a prefix. In the settings a list is called a picker: `pickers` in `settings.json` changes a list or adds one:

```json
"pickers": {
    "root": {
        "sections": [
            { "source": "calendar.next", "limit": 1, "title": "Next Event" },
            { "source": "favorites", "limit": 50, "title": "Favorites" },
            { "source": "projects", "limit": 3, "title": "Projects" },
            { "source": "browser.tabs", "limit": 3, "title": "Tabs" }
        ]
    },
    "work": {
        "title": "Work",
        "prefix": "work ",
        "sources": ["projects", "browser.tabs"],
        "order": "given"
    }
}
```

- `root` is the first list. `sections`: what comes first while nothing is typed; the rest follows. Yours replace the shipped ones, which are Next Event and Favorites, so keep those that you want. A source has to be part of the list, and shows 3 rows unless `limit` says more.
- `"without": ["appmenus", "git.init"]` leaves a source, a command or another list out of a list. In the settings window these are switches.
- `"enabled": false` switches a list off.
- `work` is a new list with the rows of two sources. With `"order": "given"` they stay in the order of `sources` while nothing is typed; without it, the rows you used come first.
- Once you type, `order` has no effect. [Search and ranking](#search-and-ranking) decides.

`projects` has the recent folders of VS Code and the ones zoxide counts. Name the folders where you keep your git repositories, and those are always in it, last:

```json
"projects.folders": ["~/Git", "~/dotfiles"]
```

Sources for this include `apps`, `apps.recent`, `browser.tabs`, `browser.bookmarks`, `commands`, `files.recent`, `projects`, `ssh`, `windows` and `zoxide`. New kinds of rows come from a [plugin](writing-plugins.md). An editor completes the other names, if `settings.json` starts with [`"$schema"`](#files).

### A prefix of your own

Only the commands (`>`), the help (`?`), `recent ` and `context ` have a prefix at first. Give one to the lists that you open most, in the settings window or here. The names are in the last column of [Lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html):

```json
"pickers": {
    "windows": { "prefix": "w " },
    "files": { "prefix": "f " },
    "tabs": { "prefix": "t " }
}
```

- Type the prefix and the list opens at once. A word needs the space after it, else it takes every text that starts with its letters.
- A prefix takes the texts that start with it out of the first list. With the prefix `color ` for **Colors**, `color pick` no longer finds a command of that name. Short ones get in the way less.
- `"prefix": ""` takes a prefix away, also a shipped one.
- A [link](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html#your-own-links) can have a prefix too. A command cannot get one; give it [a key](#keys) or an alias.

### Lists of commands

`commands` gives a list a fixed set of commands. With `"presenter": "keyPanel"` they are drawn as tiles, and one key runs a command. This needs the Spoon [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html); without it you get a list with a search field. The tiles do not take the focus from the app in front. In `settings.json`:

```json
"pickers": {
    "sound": {
        "title": "Sound",
        "presenter": "keyPanel",
        "commands": [
            "audio.setOutputDevice",
            { "command": "media.volumeDown", "mnemonic": "j", "after": "stay", "repeat": true },
            { "command": "media.volumeUp", "mnemonic": "k", "after": "stay", "repeat": true }
        ]
    }
}
```

A key for it in `keybindings.json`:

```json
{ "key": "ctrl+alt+s", "command": "quickOpen", "args": { "picker": "sound" }, "global": true }
```

- `mnemonic`: the letter of a tile. If omitted, a free letter is used.
- `"after": "stay"`: the list stays open. Otherwise the command runs when you let the key go.
- `"repeat"`: the command repeats while its key is held.

Two such lists are included: Media: Show Controls, drawn as tiles, and Window: Show Controls, with a search field. `"presenter": "keyPanel"` turns the second into tiles too, and `"presenter": ""` turns the first into a list with a search field:

```json
"pickers": { "windows.controls": { "presenter": "keyPanel" } }
```

### A grid

`"presenter": "grid"` shows a list as a grid, with the search field above it. This is for rows that you find by their picture, and needs the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.24 or newer; without it you get the plain list. **Emoji**, **Icons** and **Screenshots** are grids. The arrow keys move in the grid, so left and right do not move in the text. `""` makes a grid a list again:

```json
"pickers": { "files.downloads": { "presenter": "grid" }, "icons": { "presenter": "" } }
```

![The emoji as a grid, narrowed by the word congrats](https://saemeon.github.io/CommandLayer.spoon2/example-emoji-1.svg)

### Home

The Home list (View: Show Home) leads to other lists. Its rows are yours to set. `sound` is the list made [above](#lists-of-commands):

```json
"pickers": {
    "home": {
        "commands": [
            "system.lockScreen",
            { "picker": "media.controls" },
            { "picker": "sound", "title": "Sound" }
        ]
    }
}
```

## Search and ranking

These settings are on the page Search of the settings window.

| Setting | Values |
|---|---|
| `quickOpen.matchType`: how a text finds a row | `fuzzy` (default): other letters may stand between the typed ones, so `stdio` finds Visual Studio Code. `words`: the letters stand together, or each part starts a word, so `vsc` finds it. `contiguous`: the letters stand together, so `stud` finds it |
| `quickOpen.smartCase` | `false` (default): capitals make no difference. `true`: once you type a capital, capitals and small letters must all be as in the title. Accents never count: `zurich` finds Zürich |
| `quickOpen.matchStrictness`: how loose a fuzzy match can be | `medium` (default): most letters stand together or start words. `low`: they can be anywhere in the title, in their order |
| `quickOpen.typoTolerance` | From `0` to `4` (default `2`): when nothing is found, so many mistakes in a word are allowed, one for every four letters. `settigns` finds System Settings |
| `quickOpen.synonyms` | Your own words that mean the same, as `["bill, invoice"]`. The launcher has many already, such as `restart, reboot`, `settings, preferences`, `and, &` and `plus, +` ([the list](../CommandLayer.spoon2/core/synonyms.js)) |
| `ranking.usage`: which of the rows you used come first | `recency` (default): used last. `frequency`: used most. `frecency`: used often, where older use counts less |
| `ranking.history` | How many of the rows you used come first (`50`), with nothing typed or where your use decides first |
| `ranking.unused`: the order of the rows you did not use | `given` (default): as the list gives them, commands and apps by name. `alphabetical`: all by name |
| `ranking.sections` | `true` (default) says where the rows you used begin, and where the others do. While you type it does so with `"ranking.whenTyped": "first"`, as in VS Code; otherwise the used rows are among the others |
| `ranking.whenTyped`: what your use does once you type | `ignore`: nothing. `tiebreak`: decides between equal matches. `bonus` (default): counts beside the match. `first`: used rows come before all others that match |
| `ranking.learn`: puts first what you picked for the same text before | `true` (default), `false` |
| `quickOpen.ranker`: what orders the rows | `ranking` (default), a ranker of a [plugin](writing-plugins.md), or empty for the match alone |

With `fuzzy` and `contiguous`, signs in the text say more, as in fzf: `'map` has these letters together, `^map` starts with them, `git !push` is without push, and `maps | mail` is either.

The table "Like Other Tools" on that page has settings that come close to VS Code, Albert, zoxide, rofi, Raycast, Flow Launcher, PowerToys Run, fzf and dmenu. Use sets a whole row. It is not exact: a tool can have scores of its own, and Spotlight, Alfred and LaunchBar do not say how they order.

The actions of `cmd+k` keep their place. What you used is kept in `state.json`.

## Aliases, favorites and fallbacks

```json
"aliases.commands": [{ "alias": "lh", "command": "windows.leftHalf" }],
"favorites.commands": ["system.lockScreen", { "command": "quickOpen", "args": { "picker": "files" }, "title": "Files" }],
"quickOpen.fallbacks": ["browser.searchWeb", "ai.ask"],
"quickOpen.without": ["system.shutDown"]
```

- An alias puts its command first when it is typed as it is.
- Favorites come first in the first list while nothing is typed. `cmd+k` adds, moves and removes them. A list is `quickOpen` with its name as `picker`, or with the `keys` that lead to a group of keybindings; `icon` changes its icon.
- Fallbacks are offered with your text when nothing matches it, in this order. Without the setting, every command that takes a text is offered.
- `quickOpen.without` switches commands off: no list shows them and [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html) does not find them. Their keys still run them. The switch of a command in the settings window writes it.

![Four favorites are at the top of the first list](https://saemeon.github.io/CommandLayer.spoon2/example-favorites-1.svg)

## Look

The Spoon RichChooser draws the list with headings and a theme: see [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). Without it you get [the plain list](https://saemeon.github.io/CommandLayer.spoon2/plugin-chooser.html). [Key Panel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) draws tiles.

### Opening

```json
"quickOpen.screen": "mouse",
"quickOpen.preserveInput": 90
```

- `quickOpen.screen`: the screen the launcher opens on: `focusedWindow` (the default), `mouse` or `primary`.
- `quickOpen.preserveInput`: for how many seconds your text comes back after you close the launcher without a pick. `0` always opens the launcher empty.
- `quickOpen.showToggled`: On or Off beside a command that switches something, such as Toggle Dark Mode. `false` leaves it out.
- `quickOpen.showKeybindings`: `false` leaves out the key beside a command. RichChooser draws it as keys at the right.
- `quickOpen.compact`: `true` shows only the search field until you type. Arrow down shows the list.

### Your own colours

`quickOpen.style` goes over the theme, in lists, in tiles and in the display of Voice. All fields are optional.

```json
"quickOpen.style": { "borderColor": "#FF9500", "borderWidth": 1.5, "cornerRadius": 18, "selectionColor": "#0A84FF73" }
```

- Colours, as `#RRGGBB` or with transparency `#RRGGBBAA`: `backgroundColor` (without it the simple list is glass), `borderColor`, `textColor`, `subTextColor`, `selectionColor`.
- Sizes in points: `borderWidth`, `cornerRadius`.

### Preview

This is experimental and off at first:

```json
"quickOpen.preview": true
```

A pane to the right of the list then shows what is in the highlighted row: the start of a text file, a picture, the first page of a PDF, the names in a folder, or the lines around a line found with "Search In…". It needs room beside the list, so a wide list leaves it out. A file that is only in the cloud is not downloaded for it.

## Your own entries

Each of these plugins has entries of your own, in a setting or a file:

| You want | Plugin |
|---|---|
| A link, or a search of a website | [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html) |
| A text to paste | [Snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) |
| A command line, or a list made from what it prints | [Shell Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html) |
| A script | [AppleScript](https://saemeon.github.io/CommandLayer.spoon2/plugin-applescript.html), [Shortcuts](https://saemeon.github.io/CommandLayer.spoon2/plugin-shortcuts.html), [Raycast](https://saemeon.github.io/CommandLayer.spoon2/plugin-raycast.html) |
| A command for a text, a file, a folder or a link, in VS Code's format | [Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) |
| A command for one web page | [Site Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-sites.html) |
| An email that you send often | [Share](https://saemeon.github.io/CommandLayer.spoon2/plugin-share.html#emails-you-send-often) |
| A file to start from | [Files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#new-files-and-folders) |
| A question for an AI, or a way to rewrite a text | [AI](https://saemeon.github.io/CommandLayer.spoon2/plugin-ai.html), [Rewrite](https://saemeon.github.io/CommandLayer.spoon2/plugin-rewrite.html) |

![The text papers bees is typed, and the lines that a shell command prints are rows](https://saemeon.github.io/CommandLayer.spoon2/example-shell-1.svg)

### Placeholders

They work in links, [templates for new files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#settings-for-new-files), shell commands, [lists from a command line](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html#lists-from-a-command-line) and AppleScripts. [Your own tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) and [snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) have those of VS Code. In a shell command and in an AppleScript a value comes with its own quotes, so do not put quotes around a placeholder there.

Without a value, such as `${selectedText}` with nothing selected, nothing is opened, pasted or made. Only a shell command runs all the same, with an empty text in that place.

| Placeholder | What it becomes |
|---|---|
| `${query}` | The text you type. Only in links and in [`spoons.methods`](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html) |
| `${selectedText}` | The selected text |
| `${clipboard}` | The text you copied. A copy from a password manager is left out |
| `${url}`, `${pageTitle}` | The page in front, in a browser |
| `${date}` | Today, as `2027-01-31` |
| `${date:D MMMM YYYY}` | Today in another form |
| `${date+7d}`, `${date-1M:MMMM}` | Another day: here in a week, and the month before |
| `${input:Which host}` | A text that you are asked for. In a list only in `args`; in tasks see [inputs](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) |
| `${pick:one,two}` | A choice that you are asked for. In a list only in `args`, and not in tasks |

Every other context key works as well. "Inspect Context Keys" lists them all with their value now.

**The form of a date**

| Letters | Meaning |
|---|---|
| `YYYY`, `YY` | Year |
| `MMMM`, `MMM`, `MM`, `M` | Month: name, short name, two digits, number |
| `DD`, `D` | Day |
| `dddd`, `ddd` | Day of the week: name, short name |
| `HH`, `H`, `hh`, `h`, `A` | Hour to 23, hour to 12, AM or PM |
| `mm`, `ss` | Minutes, seconds |
| `[at]` | A text that stays as it is |

Steps are in `y`, `M`, `w`, `d`, `h` and `m`: years, months, weeks, days, hours and minutes. Several work too: `${date+1M-1d}`.

**Modifiers** change a value. They have the names of VS Code's snippets, and `trim` is added:

- `${selectedText:/upcase}`, `/downcase`, and `/capitalize` for the first letter.
- `${clipboard:/trim}` without the space around it.
- Several, one after the other: `${clipboard:/trim:/downcase}`.

## What a command requires

Conditions that have to be true before a command runs. Every command has the setting `<command>.requires` for them. It takes the place of what the plugin says, and `[]` requires nothing. The program that a whole plugin needs stays required. This is still an experiment, so the settings may change.

```json
"plex.watch.requires": ["tailscaleOn", "filmServerOn", "wiimSource == 'HDMI'"],
"contextKeys": {
    "filmServerOn": {
        "title": "Film Server",
        "check": "curl -sf -m 4 http://films.example:32400/identity",
        "hint": "start Plex on the server"
    }
}
```

A condition is a [when clause](#keys) over context keys. `when` only offers a command while the condition is true; `requires` makes it true first. The conditions are met one after the other, however the command is run. `"a && b"` is the same as two conditions.

- `tailscaleOn` and `wiimSource == 'HDMI'` can be changed: the context key names the command for it. `plex.watch` and `wiimSource` come with the [Spoons MediaStack and WiiM](#other-spoons). The launcher runs that command, looks every second whether the condition is true, and gives up after 30 seconds. That command can require something itself: with `"wiim.source.requires": ["tailscaleOn"]`, everything that needs the source gets Tailscale too.
- A key such as `ripgrepInstalled` says whether a program is there. It is only checked. Without the program, the command says what it needs and comes last. In a list whose commands you named, it keeps its place.
- Any other condition, such as `!tailscaleOn`, is only checked.
- A context key that gives no value counts as not true, also with `!`.

`contextKeys` adds context keys of your own, which work in `when` clauses too. A global key cannot wait for a check, so its `when` cannot use them. `check` is a command line that succeeds while the key is true; it has five seconds. With `command` and `args` the launcher can make it true. For a command line that is `shell.run`:

```json
"contextKeys": {
    "dockerOn": { "title": "Docker", "check": "docker info", "command": "shell.run", "args": { "cmd": "open -a OrbStack" } }
}
```

## Other Spoons

The launcher uses other Spoons that you load in your `init.js`. These are from [Spoons2](https://github.com/saemeon/Spoons2), my collection. Each works without the launcher too. Load only those you want:

```js
hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" })
hs.spoons.use("KeyPanel", { source: "saemeon/Spoons2" })
hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" })
hs.spoons.use("WiiM", { source: "saemeon/Spoons2" })
hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" })
hs.spoons.use("MediaStack", { source: "saemeon/Spoons2" })
hs.spoons.use("KeyboardLock", { source: "saemeon/Spoons2" })
hs.spoons.use("Timers", { source: "saemeon/Spoons2", start: true })
hs.spoons.use("AutoQuit", { source: "saemeon/Spoons2", config: { apps: { "com.apple.Preview": 30 } }, start: true })
```

RichChooser draws [the list](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). KeyPanel draws the [tiles](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) of the media controls and of key sequences. ScreenEffects plays confetti and other effects. WiiM lists and steers [WiiM speakers](https://saemeon.github.io/CommandLayer.spoon2/spoon-WiiM.html). VoiceInput listens for [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html). MediaStack brings [Plex, qBittorrent, Radarr and Sonarr](https://saemeon.github.io/CommandLayer.spoon2/spoon-MediaStack.html). KeyboardLock, Timers and AutoQuit are small helpers; AutoQuit quits only the apps you name there, each after its minutes. All of them have [a page](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons). Hammerspoon downloads a Spoon the first time; `hs.spoons.update("KeyPanel")` in its console gets a newer version.

[TextCapture](https://github.com/hugoh/TextCapture.spoon2) is by hugoh. It copies the text in an area of the screen:

```js
hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" })
```

[The Spoons that add something to the launcher](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons), by many people, are on the website. To look for more from the launcher, open [Find Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-findspoons.html). What a Spoon can do beside its own actions is a setting of [Other Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html).
