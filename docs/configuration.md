# Configuration

- [Settings window](#settings-window): [keys and tokens](#keys-and-tokens)
- [Files](#files)
- [Several Macs](#several-macs)
- [Plugins and the apps they use](#plugins-and-the-apps-they-use)
- [Keys](#keys): [a modifier as a key](#a-modifier-as-a-key), [several commands with one key](#several-commands-with-one-key), [a key for the open document](#a-key-for-the-open-document), [key sequences](#key-sequences)
- [Lists and their order](#lists-and-their-order): [a prefix of your own](#a-prefix-of-your-own), [lists of commands](#lists-of-commands), [a grid](#a-grid), [home](#home)
- [Search and ranking](#search-and-ranking)
- [Aliases, favorites and fallbacks](#aliases-favorites-and-fallbacks)
- [Look](#look): [opening](#opening), [a list drawn by RichChooser](#a-list-drawn-by-richchooser), [your own colours](#your-own-colours), [tiles](#tiles), [the simple list](#the-simple-list), [preview](#preview), [menu bar](#menu-bar)
- [Your own entries](#your-own-entries): [placeholders](#placeholders), [links](#links), [snippets](#snippets), [shell commands](#shell-commands), [lists from a command line](#lists-from-a-command-line), [AppleScripts](#applescripts), [your own tasks](#your-own-tasks), [emails you send often](#emails-you-send-often), [new files](#new-files), [rewriting a text](#rewriting-a-text), [questions for an AI app](#questions-for-an-ai-app), [tasks of a project](#tasks-of-a-project)
- [Smaller settings](#smaller-settings): [append to the clipboard](#append-to-the-clipboard), [when you are free](#when-you-are-free)
- [What a command requires](#what-a-command-requires)
- [Other Spoons](#other-spoons): [find a Spoon](#find-a-spoon), [the actions of a Spoon](#the-actions-of-a-spoon)

Every setting, with its default, is in the [reference](reference.md).

## Settings window

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](../assets/settings.png)

"Open Settings", in the launcher or the menu bar, opens it.

The window belongs to Hammerspoon, so it is under Hammerspoon's icon in the Dock. A click on that icon opens Hammerspoon's console. To open these settings instead, choose "Call hs.onRelaunch" for "When launched while running" in Hammerspoon's own settings, on the page Advanced.

| Page | What is on it |
|---|---|
| Changed | Everything you have changed |
| General, Search, Appearance | The settings of the launcher itself. Search also has the aliases, the favorites and whether the first list offers fallbacks. General lists the keys you start with |
| Voice | Everything on [voice](using.md#voice): its switch, settings and keys. The plugin Voice has the same page. Here only while VoiceInput is loaded |
| Keybindings | Every key, with what it runs and when it works. Click a row to add or remove its keys. The settings for key sequences are folded on top |
| Lists | For each list: its keys, sources, prefix, order and what comes first. New lists are made here. The lists of a plugin that is off are not shown |
| Plugins | For each plugin: its switch, its settings, its lists and its commands. A command has an alias, its keybindings and a switch, and so has each app on the page Applications |
| About | The version, and links to the changelog, the code and the documentation |

- The search covers settings, keys, lists and plugins. A blue bar marks what you changed; Reset puts the default back.
- "Set Keybinding…", in the actions of a row (`cmd+k`), opens the window at that row. "Configure Command" and "Configure Plugin" open it at a command and at its plugin.
- An entry of a list, such as a link or a shell command, is one row. Click it to edit it.
- The pages of the plugins Tasks and Snippets show [your tasks](#your-own-tasks) and [your snippets](#snippets) as rows too, and write into their files. What is rare has no field there, and stays in the file as it is. Snippets of VS Code are shown and not changed.
- A mistake in your files is counted at the top and shown at its setting. One in `<command>.requires` is only in the list of problems, as these settings have no field in the window yet.

The window has no settings of its own. It reads what the launcher and the plugins declare, shows what your files say, and writes your change into them:

- Only the changed value is written. Your comments, order and layout stay. A value set back to its default is taken out.
- A file with a mistake is not written. The window says so until the mistake is solved.
- You can edit the files by hand at any time; the window shows it.

Your own plugins get a page too. See [Settings of a plugin](plugins.md#settings-of-a-plugin).

### Keys and tokens

Some plugins need a token or a key of an account, such as [Todoist, Notion, Linear and Slack](using.md#online-accounts). "Set Token…" asks for it in a dialog that hides it, and "Remove Token" takes it away. In the window these are the buttons Set… and Remove on the page of the plugin. The window shows only whether there is one.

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
- `tasks.json`: [your own tasks](#your-own-tasks), in VS Code's format. "Open User Tasks" makes and opens it. Each task is a command. `"$schema": "./tasks.schema.json"` turns on completion.
- `sites/*.jsonc`: commands for one web page, `{ "name", "match", "commands": [{ "title", "keys" or "js" }] }`; `match` is a regular expression on the URL. `js` works in Chromium browsers only: switch on View, Developer, Allow JavaScript from Apple Events there first.
- `snippets/`: [your snippets](#snippets), in VS Code's format.
- `templates/`: files to [start a new file from](#new-files).
- `plugins/`: your own plugins, one file each. A small one can also be [in your `init.js`](plugins.md#in-your-initjs).

The launcher reloads the files when they are saved and shows mistakes in one alert. A wrong value is left out, and the rest counts. A file that cannot be read, for example because of a missing comma, does not count at all until you correct it: all settings are the defaults, or your own keys are gone and the default ones are back. "Show Problems" lists every mistake. A change to a plugin needs a reload of Hammerspoon.

## Several Macs

The [files](#files) can lie in a repository of your dotfiles, so that every Mac has the same launcher. Set `userDir` to the folder there, or make the usual folder a link to it. With a link for each single file the launcher does not notice when `git pull` changes one: run "Command Layer: Reload" then.

| Goes with the files | Stays on each Mac |
|---|---|
| `settings.json`, with your links, favorites and aliases | `state.json`: the rows you used and the texts you typed |
| `keybindings.json` | `arrangements.json`: saved [window arrangements](using.md#all-windows-at-once), which name the displays of this Mac and the titles of its windows |
| `tasks.json`, `snippets/`, `sites/`, `templates/` and `plugins/` | `settings.schema.json` and `tasks.schema.json`: the launcher writes them anew when it loads |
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

**A setting that differs by Mac.** `settings.json` has no way to say this: each value in it counts on every Mac. A small plugin in `plugins/` can give another default. This one, saved as `plugins/mac.js`, does so on a Mac with the file `~/.work-mac`, which you make there and keep out of the repository:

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

The names of the plugins are in the [reference](reference.md#plugins).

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

`files.revealInFinder`, `files.quickLook`, `files.copy`, `files.openInEditor`, `files.openInTerminal` and `system.openWith` work the same way. Without [an open document](using.md#the-open-document) they ask for a file.

### Key sequences

A key in `keybindings.json` can be followed by letters or digits. It needs `"global": true`. After the first key, tiles show the keys that can follow. They need the Spoon [KeyPanel](#tiles):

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

Sources for this include `apps`, `apps.recent`, `browser.tabs`, `browser.bookmarks`, `commands`, `files.recent`, `projects`, `ssh`, `windows` and `zoxide`. New kinds of rows come from a [plugin](plugins.md). An editor completes the other names, if `settings.json` starts with [`"$schema"`](#files).

### A prefix of your own

Only the commands (`>`), the help (`?`), `recent ` and `context ` have a prefix at first. Give one to the lists that you open most, in the settings window or here. The names are in the [reference](reference.md#lists):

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
- A [link](#links) can have a prefix too. A command cannot get one; give it [a key](#keys) or an alias.

### Lists of commands

`commands` gives a list a fixed set of commands. With `"presenter": "keyPanel"` they are drawn as tiles, and one key runs a command. This needs the Spoon [KeyPanel](#tiles); without it you get a list with a search field. The tiles do not take the focus from the app in front. In `settings.json`:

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

`"presenter": "grid"` shows a list as a grid, with the search field above it. This is for rows that you find by their picture, and needs the Spoon [RichChooser](#a-list-drawn-by-richchooser) 0.24 or newer; without it you get the plain list. **Emoji**, **Icons** and **Screenshots** are grids. The arrow keys move in the grid, so left and right do not move in the text. `""` makes a grid a list again:

```json
"pickers": { "files.downloads": { "presenter": "grid" }, "icons": { "presenter": "" } }
```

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
| `quickOpen.synonyms` | Your own words that mean the same, as `["bill, invoice"]`. The launcher has many already, such as `restart, reboot` and `settings, preferences` ([the list](../CommandLayer.spoon2/core/synonyms.js)) |
| `ranking.usage`: which of the rows you used come first | `recency` (default): used last. `frequency`: used most. `frecency`: used often, where older use counts less |
| `ranking.history` | How many of the rows you used come first (`50`), with nothing typed or where your use decides first |
| `ranking.unused`: the order of the rows you did not use | `given` (default): as the list gives them, commands and apps by name. `alphabetical`: all by name |
| `ranking.sections` | `true` (default) says where the rows you used begin, and where the others do. While you type it does so with `"ranking.whenTyped": "first"`, as in VS Code; otherwise the used rows are among the others |
| `ranking.whenTyped`: what your use does once you type | `ignore`: nothing. `tiebreak`: decides between equal matches. `bonus` (default): counts beside the match. `first`: used rows come before all others that match |
| `ranking.learn`: puts first what you picked for the same text before | `true` (default), `false` |
| `quickOpen.ranker`: what orders the rows | `ranking` (default), a ranker of a [plugin](plugins.md), or empty for the match alone |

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
- `quickOpen.without` switches commands off: no list shows them and [Voice](using.md#voice) does not find them. Their keys still run them. The switch of a command in the settings window writes it.

## Look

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

### A list drawn by RichChooser

The Spoon [RichChooser](https://github.com/saemeon/Spoons2#richchooser) draws the list with headings, and marks the letters that match. [Load it](#other-spoons), and the launcher uses it. How it looks is on the page Appearance of the settings window, or in `settings.json`:

```json
"richchooser.layout": "large",
"richchooser.theme": "Graphite"
```

- `richchooser.layout` has the sizes and what a row shows: `large`, `standard`, `compact`, `spacious`, `plain`, or [one of your own](https://saemeon.github.io/Spoons2/RichChooser.html).
- `richchooser.theme` has the colours: `Amber`, `Violet`, `Graphite`, or a theme for VS Code. The settings window offers those that VS Code and its extensions have on your Mac. Each theme goes with each layout.
- `richchooser.lightTheme` is another one for when macOS is in light mode. `Amber`, `Violet` and `Graphite` are light and dark, so they need none; most themes for VS Code are one of the two.
- `richchooser.width` and `richchooser.textSize` are in points. Without them they are those of the layout.
- The settings window shows a picture of the list on the pages Appearance and RichChooser, in light or dark mode. It follows each change.
- On a slow Mac: `plain` draws in about a third of the time of the other layouts, and `"quickOpen.showKeybindings": false` saves up to a third in those. Themes and headings cost next to nothing.
- `"quickOpen.presenter": "chooser"` goes back to the launcher's own simple list. While the Spoon is not loaded, or is older than version 0.22, the launcher draws the list itself.

### Your own colours

`quickOpen.style` goes over the theme, in lists, in tiles and in the display of Voice. All fields are optional.

```json
"quickOpen.style": { "borderColor": "#FF9500", "borderWidth": 1.5, "cornerRadius": 18, "selectionColor": "#0A84FF73" }
```

- Colours, as `#RRGGBB` or with transparency `#RRGGBBAA`: `backgroundColor` (without it the simple list is glass), `borderColor`, `textColor`, `subTextColor`, `selectionColor`.
- Sizes in points: `borderWidth`, `cornerRadius`.

### Tiles

- Tiles need the Spoon KeyPanel, version 0.5 or newer, [loaded in your `init.js`](#other-spoons).
- They have the theme of [the list](#a-list-drawn-by-richchooser): `richchooser.theme` and `richchooser.lightTheme`. The display of [Voice](using.md#voice) has it too, with VoiceInput 0.2 or newer.

### The simple list

Without RichChooser, the plugin Hammerspoon Chooser draws the list. It has settings of its own:

```json
"chooser.width": 0.5,
"chooser.visibleRows": 12,
"chooser.textSize": 15
```

- `chooser.width` is a share of the screen (0.4). The others are `chooser.subTextSize`, `chooser.querySize`, `chooser.queryColor` and `chooser.placeholderColor`.

### Preview

This is experimental and off at first:

```json
"quickOpen.preview": true
```

A pane to the right of the list then shows what is in the highlighted row: the start of a text file, a picture, the first page of a PDF, the names in a folder, or the lines around a line found with "Search In…". It needs room beside the list, so a wide list leaves it out. A file that is only in the cloud is not downloaded for it.

### Menu bar

An item in the menu bar opens the launcher, its settings and your files, shows problems and reloads. Its sign changes when one of your files has a mistake. `"menubar.enabled": false` removes it; `menubar.commands` sets its entries: a command's id, `{ "command", "title", "args" }`, or `"-"` for a line.

## Your own entries

### Placeholders

They work in links, [templates for new files](#new-files), shell commands, [lists from a command line](#lists-from-a-command-line) and AppleScripts. [Your own tasks](#your-own-tasks) and [snippets](#snippets) have those of VS Code. In a shell command and in an AppleScript a value comes with its own quotes, so do not put quotes around a placeholder there.

Without a value, such as `${selectedText}` with nothing selected, nothing is opened, pasted or made. Only a shell command runs all the same, with an empty text in that place.

| Placeholder | What it becomes |
|---|---|
| `${query}` | The text you type. Only in links and in [`spoons.methods`](#the-actions-of-a-spoon) |
| `${selectedText}` | The selected text |
| `${clipboard}` | The text you copied. A copy from a password manager is left out |
| `${url}`, `${pageTitle}` | The page in front, in a browser |
| `${date}` | Today, as `2027-01-31` |
| `${date:D MMMM YYYY}` | Today in another form |
| `${date+7d}`, `${date-1M:MMMM}` | Another day: here in a week, and the month before |
| `${input:Which host}` | A text that you are asked for. In a list only in `args`; in tasks see [inputs](#your-own-tasks) |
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

### Links

```json
"quicklinks.links": [
    { "title": "Hammerspoon Documentation", "url": "https://www.hammerspoon.org/docs/" },
    { "title": "Search GitHub", "url": "https://github.com/search?q=${query}", "prefix": "gh " },
    { "title": "Look Up in Scholar", "url": "https://scholar.google.com/scholar?q=${selectedText}" }
]
```

These web searches are there at first:

- Search Google Scholar
- Search GitHub
- Search GitHub Repositories
- Search npm
- Search MDN
- Search Stack Overflow

They have no prefix. Pick one and type the text, or type the text first: when it finds nothing, they are offered for it.

A list of your own in `settings.json` takes their place, so copy those that you want to keep. In the settings window they are rows: change one, take it out, or add your own beside them. `[]` leaves no link.

`${query}` is what you type. With the example above, `gh hammerspoon` searches at once. The other [placeholders](#placeholders) work too.

Two more fields say how a link opens:

```json
"quicklinks.links": [
    { "title": "Mail", "url": "https://mail.example.com", "revealIfOpen": true },
    { "title": "Shared Calendar", "url": "https://calendar.example.com", "application": "org.mozilla.firefox" }
]
```

- `revealIfOpen` goes to the tab that shows the page, when there is one. It looks in Safari and in the Chromium browsers that run. The address has to be the same. A `/` at the end does not count, and a part after `#` counts only when your link has one. A page that sends you on to another address is not found.
- `application` is the bundle id of the app that opens the link, in place of your browser. `osascript -e 'id of app "Firefox"'` prints the one of Firefox. With both fields, only the tabs of that app are looked at.

### Snippets

Texts that you write often. They are files in the folder `snippets/` beside `settings.json`, in the form of [VS Code's snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets): `*.code-snippets`, or `python.json` for one language. "Configure Snippets" makes the first file, or opens one.

```jsonc
{
  "Reply": {
    "prefix": "reply",
    "body": ["Dear ${1:name},", "", "$0", "", "Kind regards", "Ada"],
    "description": "An answer to a mail"
  },
  "Quote": { "prefix": "quote", "body": "> ${CLIPBOARD}" },
  "Name and Path": { "body": "${TM_FILENAME}: ${TM_FILEPATH}" }
}
```

| Command | What it does |
|---|---|
| Insert Snippet… | Pastes it into the app in front. Each snippet is also in the first list |
| Copy Snippet… | Copies it |
| Expand Prefix | For a [key](#keys) of your own. Type `reply`, press the key, and the snippet is in its place. Or select a text that is a prefix |
| Insert Snippet for File…, Copy Snippet for File… | On a file's row: a snippet with the name or path of a file in it |

- **Gaps.** The launcher asks for `$1`, `${2:name}` and `${3|a,b|}` first, all in one window, and then pastes. In VS Code you go from gap to gap with tab; that is not possible in another app. `$0` is where the cursor goes, up to 500 signs back.
- **Variables.** Those of VS Code, such as `${CLIPBOARD}`, `${TM_SELECTED_TEXT}`, `${CURRENT_YEAR}` and `${UUID}`. An empty one takes its default: `${CLIPBOARD:nothing}`. Changes such as `${1/(.*)/${1:/upcase}/}` work as in VS Code.
- **Added here:** every context key, such as `${pageTitle}`, and [dates](#placeholders) such as `${date+7d:D MMMM}`.
- `include` and `exclude` say for which files a snippet with a file's name is, for example `["*.md"]`.
- **What differs.** `TM_LINE_NUMBER`, `WORKSPACE_NAME` and others that only an editor knows need a default, or the snippet is left out. `scope` does not limit a snippet; its row names the language. `isFileTemplate` has no effect: see [new files](#new-files). "Show Problems" names these.
- `"snippets.includeVSCode": true` adds the snippets that you have in VS Code. They are only read.
- A key pastes one with `"command": "snippets.insert", "args": { "snippet": "Reply" }`.
- The text goes through the clipboard and stays there.
- Expand Prefix needs an app that tells macOS what is selected. It does not work in a terminal.
- Nothing watches what you type. The Spoon [Snippets](https://github.com/treyg/hs2-spoons) does that. While it is loaded, the launcher shows its snippets beside your own and pastes them as they are. The Spoon's own `!date`, `!time` and `!ts` are not shown.
- If [Raycast](https://www.raycast.com) keeps your snippets, the row "Raycast: Search Snippets" of the plugin Raycast opens its search.

### Shell commands

```json
"shell.commands": [
    { "title": "Flush DNS", "cmd": "dscacheutil -flushcache" },
    { "title": "Count Words", "cmd": "echo ${selectedText} | wc -w" },
    { "title": "Disk Usage", "cmd": "du -sh ~/${pick:Desktop,Documents,Downloads}/*", "output": "window" },
    { "title": "Look Up a Host", "cmd": "dig +short ${input:Which host}", "output": "window" }
]
```

- A [placeholder](#placeholders) is written as one quoted word, so that no text can run as a command. Do not put quotes around it: inside quotes, backticks, a comment, `$((…))` or a here-document the command does not run, and the launcher says so.
- `output`: `"alert"` shows the last line for a moment, `"window"` all of it.

A command with more than one question asks them together, in a small window. Return runs it, escape leaves it. `"form.enabled": false` asks one after the other in the launcher.

### Lists from a command line

A list from a command line: each line that it prints is a row.

```json
"shell.lists": [
    { "title": "Papers", "cmd": "ls -d ~/Papers/*.pdf", "prefix": "papers " },
    { "title": "Branches", "cmd": "git branch --format='%(refname:short)'", "cwd": "~/Code/site",
      "command": "shell.run", "args": { "cmd": "git -C ~/Code/site switch ${line}" } }
]
```

- Pick Papers in the launcher and its rows appear, or type `papers ` and a part of a name.
- A row that is a file or a folder has the actions of one with `cmd+k`. Return opens a file, a folder or a web address, and copies any other text.
- `command` and `args` run something else with the row. `${line}` is the row's line. In a `cmd` it is one quoted word. `args` can also ask, with `${input:Name}`; the `cmd` of the list cannot, as it also runs while you type.
- A key opens a list with `"command": "shell.pickFromList", "args": { "list": "Papers" }`.
- A list has 1000 rows at most.

### AppleScripts

Each script is a row in the launcher:

```json
"applescript.scripts": [
    { "title": "Say What I Copied", "script": "say ${clipboard}" }
]
```

### Your own tasks

A task is a command that you write yourself, in `tasks.json`. The file has the form of [VS Code's](https://code.visualstudio.com/docs/debugtest/tasks), so a task from there works here.

```jsonc
{
  "version": "2.0.0",
  "tasks": [
    { "label": "Count Lines", "type": "shell", "command": "wc -l ${file}", "presentation": { "reveal": "never" } },
    { "label": "Open Ticket", "type": "open", "command": "https://example.com/browse/${0}", "match": "[A-Z]+-[0-9]+" },
    { "label": "Save in the Web Archive", "type": "open", "command": "https://web.archive.org/save/${url}" },
    { "label": "Build Site", "type": "shell", "command": "make html", "options": { "cwd": "~/Code/site" } },
    { "label": "Show Site", "type": "open", "command": "http://localhost:8000", "dependsOn": "Build Site" }
  ]
}
```

**Each task is a command.** "Count Lines" has the id `tasks.countLines`, so it can have a key and an alias. A new label is a new id.

**A variable says what a task is for.** It is then offered with `cmd+k` on such a row, and with `cmd+.` for what is in front. Started from the first list or a key, it takes what is in front, or asks.

| In the task | It is for |
|---|---|
| `${file}`, `${fileBasename}`, `${fileDirname}`, `${relativeFile}` and the others of a file | a file |
| `${workspaceFolder}`, `${workspaceFolderBasename}` | a project or a folder |
| `${selectedText}` | a text |
| `${url}` | a link |

- With `match`, a task is only for what fits the regular expression. `${0}` is what was found, `${1}` its first group. Without one of the variables above it is about a text.
- `when` is a further [condition](#keys).
- `${clipboard}`, `${date}` and the other [placeholders](#placeholders) work too, and so do `${env:NAME}` and `${userHome}`. Questions are `inputs`, as in VS Code.

**The types**

| `type` | What `command` is |
|---|---|
| `shell` | A command line. `args` are quoted as in VS Code |
| `process` | A program, with `args` |
| `npm` | Nothing: `script` names a script of `package.json`. In your own file it needs `options.cwd`. The lock file says whether npm, pnpm, yarn or bun runs it |
| `open` | An address or a file |
| `commandLayer` | The id of a command of the launcher. `args` is an object |

`open` and `commandLayer` are ours and work in your own file only.

**Where it runs.** A task runs in a terminal window. With `"presentation": { "reveal": "never" }` it runs in the background, and its last line is shown for a moment. With `"silent"` a window shows all it said when it fails. `"close": true` closes the terminal at the end, and `"panel": "new"` takes a new one.

**Several in order.** `dependsOn` runs other tasks first: all together, or one after the other with `"dependsOrder": "sequence"`. One that fails stops the rest.

**What cannot work.** VS Code's `${lineNumber}`, `${config:…}` and `${command:…}`, the task types of its extensions, and an input that is a password. Such a task is left out. `problemMatcher`, `runOptions` and the rest of `presentation` have no effect. "Show Problems" names each of them.

"Add to the Right-Click Menu" adds an entry to the menus of other apps, which opens the list Context, with your tasks first.

### Emails you send often

```json
"share.mails": [
    { "title": "Send Mail to Work", "to": "me@example.com", "subject": "For work" }
]
```

Select files in Finder and pick Send Mail to Work: a new email opens with the files, the address and the subject. You check it and send it. Without files it takes the selected text, or the address of the page in front.

### New files

"New File from Template…" copies a file from `templates/` in [the launcher's folder](#files). Each file there is a template, and so is a document that macOS keeps as a folder.

```json
"files.templatesFolder": "~/Documents/Templates",
"files.afterNew": "edit"
```

- `files.afterNew` says what happens with a new file, also an empty one: `open` (default) opens it in its default app, `edit` in your code editor, and `reveal` shows it in Finder.
- In a text, the [placeholders](#placeholders) are filled in. One that the launcher does not know stays, such as `${HOME}` in a script. One that it knows is always filled in, such as `${url}`. If it has no value, such as `${selectedText}` with nothing selected, you read so and no file is made.
- A key can make a file from one template: `"command": "files.newFileFromTemplate", "args": { "template": "Letter.docx" }`. It asks for the rest.

### Rewriting a text

What [Apple's language model](using.md#rewriting-a-text) can do with the selected text is a list. Yours replaces the shipped one, so keep the entries that you use:

```json
"rewrite.prompts": [
    { "title": "Fix Spelling and Grammar", "prompt": "Correct every mistake in spelling, grammar, verb forms, agreement, word order and punctuation. Change nothing that is correct.", "keepsLength": true },
    { "title": "More Polite", "prompt": "Make the text more polite. Keep the meaning and every fact." }
]
```

- `prompt` says what to do. That the language stays and that only the text comes back is added to it. Short prompts work best.
- `keepsLength` changes nothing when the answer has other lines than the text or is much shorter or longer.
- Each entry is a row in the launcher. A key can name one: `"command": "rewrite.text", "args": { "prompt": "More Polite" }`.

### Questions for an AI app

```json
"ai.service": "chatgpt",
"ai.prompts": ["Explain this", "Find the weak point of this argument"]
```

- `ai.service` is the service that "AI: Ask" and "Ask about Selected Text…" ask: `claude` (default), `chatgpt`, `gemini` or `perplexity`.
- `ai.prompts` are the questions offered for a selected text. Yours replace the shipped ones.
- A key can ask another service: `"command": "ai.askAboutText", "args": { "service": "gemini", "prompt": "Explain this" }`. Without `prompt` it offers the questions. `service` can also be a plugin of your own with a command `<name>.ask`.

### Tasks of a project

"Run Project Task…", in the actions of a project, lists the tasks in its `.vscode/tasks.json`. The first time, it asks whether you trust the file, and again when the file has changed.

- "Run Project Task on File…" is offered on a file, when its project has tasks. It lists those with `${file}` or another variable of a file.
- "Run Build Task…" and "Run Test Task…" run the default task of that `group`.
- A task that cannot run here is grey and says why.

## Smaller settings

### Append to the clipboard

[Append to Clipboard](using.md#collecting-quotes) has no key at first. This one, in `keybindings.json`, works in every app:

```json
{ "key": "ctrl+alt+c", "command": "selection.appendToClipboard", "global": true }
```

What stands between two texts is a setting, a blank line at first. `\n` is a new line:

```json
"selection.appendSeparator": "\n\n---\n\n"
```

### When you are free

"Copy When I Am Free" names the free times within these hours and days:

```json
"calendar.freeFrom": "08:30",
"calendar.freeUntil": "18:00",
"calendar.freeWeekdays": ["monday", "tuesday", "thursday"],
"calendar.freeDays": 14,
"calendar.freeShortest": 60
```

`freeDays` counts today, and `freeShortest` is in minutes. A key can ask for another number of days:

```json
{ "key": "ctrl+alt+f", "command": "calendar.copyFreeTimes", "args": { "days": 3 }, "global": true }
```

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

RichChooser draws [the list](#a-list-drawn-by-richchooser). KeyPanel draws the [tiles](#tiles) of the media controls and of key sequences. ScreenEffects plays confetti and other effects. WiiM lists and steers [WiiM speakers](using.md#wiim-speakers). VoiceInput listens for [Voice](using.md#voice). MediaStack brings [Plex, qBittorrent, Radarr and Sonarr](using.md#films-and-series). KeyboardLock, Timers and AutoQuit are [small helpers](using.md#timers-text-from-the-screen-and-more); AutoQuit quits only the apps you name there, each after its minutes. Hammerspoon downloads a Spoon the first time; `hs.spoons.update("KeyPanel")` in its console gets a newer version.

[TextCapture](https://github.com/hugoh/TextCapture.spoon2) is by hugoh. It copies the text in an area of the screen:

```js
hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" })
```

### Find a Spoon

**Find Spoons** lists the Spoons on GitHub that carry the topic [hammerspoon2-spoon](https://github.com/topics/hammerspoon2-spoon), with what each does, and marks those you have loaded. The project [awesome-hs2](https://github.com/hugoh/awesome-hs2) collects them twice a month, and the launcher reads its data. It goes by the name, so another Spoon of the same name is marked too. A pick opens the page of the Spoon. "Copy Line for init.js", under `cmd+k`, copies the line that installs and loads it, such as `hs.spoons.use("ColorPicker", { source: "treyg/hs2-spoons" })`.

- **Read the code of a Spoon before you load it.** A Spoon can do all that Hammerspoon can: read your screen, press keys, run programs. Nobody has reviewed these Spoons.
- The rows are everything that was found, also examples and Spoons that awesome-hs2 has not accepted for its own page. Archived ones and those that cannot be installed are left out.
- The launcher installs nothing and does not change your `init.js`. You paste the line there yourself. The page of the Spoon says whether it also needs hotkeys, settings or `start: true`.
- A Spoon has no such line when its name and its folder on GitHub do not match. Its page says how to install it.
- The list is fetched from GitHub when you open it, and kept for a day or until Hammerspoon reloads.

### The actions of a Spoon

The actions that a loaded Spoon exports in `bindings` are in the first list by themselves, and **Spoons** lists only them. `spoons.skip` leaves a Spoon out. A Spoon can also bring lists, prefixes and settings of its own, as [a plugin](plugins.md#if-you-write-a-spoon). For anything else a Spoon can do, use the setting `spoons.methods`:

```json
"spoons.methods": [
    { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] },
    { "title": "Emoji Rain…", "spoon": "ScreenEffects", "method": "play", "args": ["emoji", { "text": "${query}" }] }
]
```

The first starts a countdown of 25 minutes. The second asks for a text first and puts it where `${query}` is: type 🎈, and balloons fall.

A property of a Spoon that is a text, a number or on and off is a setting too, on the page Other Spoons of the settings window:

```jsonc
"spoons.ScreenEffects.concert": "The Otters"
```

- It wins over the `config` that `init.js` gives the Spoon. Without it, the Spoon has its own value again.
- What the property is for is in the Spoon's documentation, since Hammerspoon does not tell.
- Some Spoons read a property only when they start. Give those their value in `init.js`.
- A property whose name looks like a password, a token or a key is left out. The values of the others are written into `settings.schema.json`, as every default is.
