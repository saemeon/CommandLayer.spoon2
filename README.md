# Command Layer

A keyboard launcher for macOS on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), shaped like VS Code's command palette.

![Command shift P lists the commands, command P the files and command R what is recent; then a sum, the prefixes and the window panel](assets/launcher.gif)

It is the successor of [CommandLayer.spoon](https://github.com/saemeon/CommandLayer.spoon), the version in Lua for Hammerspoon 1, written anew in JavaScript.

- Commands run by id, with `when` clauses over context keys.
- `settings.json` and `keybindings.json` in VS Code's shape, read from `~/.config/Hammerspoon2/commandlayer/`.
- Pickers with prefixes. A plugin is one file that declares commands, sources and pickers.

## The idea

**Don't fight the system, ride it.** Your Mac can already do most things: macOS, your apps, other Spoons and command line tools. What is missing is one place to reach them all with the keyboard. Command Layer is that place.

- **One layer over your tools.** You search, choose, and the launcher passes your choice on. ripgrep searches, git commits, macOS moves the window.
- **Dispatch first.** If a tool already does the job, a plugin calls it and does not build it again. So the tool stays yours: its settings, its updates, and a way to use it without the launcher.
- **Own code where it helps.** Dispatching is the preference, not a limit. A plugin is JavaScript and can do its own work: the window layouts do, and so can yours.
- **Everything is a command.** Each action has an id. You can run it from the list, a key, a panel or a script, and change it in a text file.

## How it works

```mermaid
%%{init: {"flowchart": {"rankSpacing": 30, "nodeSpacing": 18, "padding": 10}}}%%
flowchart LR
    you(["You"])
    presenter["<b>Presenter</b><br>how it looks<br><br>Searchable list<br>Interactive panel<br>Actions for an item"]
    kernel["<b>Kernel</b><br>finds and ranks,<br>runs your choice"]
    plugins["<b>Plugins</b><br>define the commands<br><br>Windows → macOS<br>Tabs → Brave<br>Search In… → ripgrep<br>Git → git, lazygit<br>Help → own code<br>...<br>Presenter, icon theme"]
    tools["<b>External tools</b><br>do the work<br><br>macOS<br>Apps<br>Command line tools<br>Other Spoons"]

    you -- "search and<br>choose" --> presenter
    presenter -- "search text,<br>your choice" --> kernel
    kernel -- "run the<br>chosen command" --> plugins
    plugins -- "dispatch" --> tools
    presenter <-- "opens it with<br>a ranked list" --> kernel
    kernel <-- "available commands<br>and items" --> plugins
    presenter <-- "configure" --> plugins

    %% Real arrows back would reorder the boxes, so the last three hide their front heads.
    linkStyle 4,5,6 marker-end:none
```

- The **kernel** knows no plugin, picker or kind of row by name. It matches what you type, asks the plugins for rows and runs commands by id.
- A **plugin** declares sources, commands, pickers and keys. Most plugins dispatch to a tool; some do the work in their own code.
- The **presenter** is a plugin too. It only draws rows and reports a pick, so another one can replace it.

## Install

Command Layer needs [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), version 2.0.1 or later. It is tested on 2.0.1 only. Add this to your Hammerspoon 2 `init.js`:

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    hotkeys: "default",
    start: true,
})
```

`alt+space` then opens the launcher. To use another key, give `hotkeys: { enter: [["cmd"], "space"] }`.

## Permissions

macOS asks for each of these the first time a feature needs it.

- **Accessibility**, for Hammerspoon 2: the hotkey, the windows of other apps, their menu items, and keys sent to an app.
- **Automation**, for each app that Hammerspoon 2 controls: your browser for its tabs, Finder, and Terminal.

## Use

Type to search apps, commands and everything else in the root. A prefix opens one picker, and a picker is also found by its name: type `wind` and pick "Open Windows".

| Prefix | Picker |
| --- | --- |
| `>` | Commands |
| `?` | Help: every prefix |
| `files ` | Files |
| `windows ` | Open windows |
| `tabs `, `bookmarks `, `history ` | Browser tabs, bookmarks and history |
| `menus ` | Menu items of the app in front |
| `recent ` | Recent projects, tabs, windows and apps |
| `context ` | What is in front: the page, the selection, the window |
| `projects ` | Projects |
| `zoxide ` | Folders you visit, in zoxide's order |
| `repos `, `prs `, `issues ` | Your GitHub repositories, pull requests and issues |
| `processes ` | Processes |
| `shortcuts ` | Shortcuts of the Shortcuts app |
| `systemsettings ` | Panes of System Settings |
| `settings ` | Every setting, its value now and what it does |
| `keybindings ` | Every keyboard shortcut in effect |
| `spoons ` | Actions of your other Spoons |
| `icons ` | Icon names for plugins |
| `awake ` | Keep awake |
| `brew install `, `brew search `, `brew info ` | Homebrew |

Keys while the launcher is open:

| Key | Does |
| --- | --- |
| `cmd+k` | Shows the actions for the selected row |
| `cmd+p` | Files |
| `cmd+r` | Recent |
| `cmd+.` | Context |
| `cmd+shift+p`, `cmd+o` | Commands |

## Your files

They are in `~/.config/Hammerspoon2/commandlayer/`, or in the folder you give as `userDir`.

- `settings.json`: settings in VS Code's shape, such as `"quickOpen.iconTheme": "codicons"`. With `"$schema": "./settings.schema.json"` in it, an editor completes them.
- `keybindings.json`: a list of `{ "key", "command", "args", "when" }`.
- `sites/*.jsonc`: commands for one web page, `{ "name", "match", "commands": [{ "title", "keys" or "js" }] }`; `match` is a regular expression on the URL.
- `plugins/`: your own plugins, one file each.

A mistake in a file shows in one alert, and the files load again when you save.

## The look

`quickOpen.style` in `settings.json` styles the list and the key panels. Leave out what should stay as it is; saving the file takes effect at once.

```json
"quickOpen.style": { "borderColor": "#FF9500", "borderWidth": 1.5, "cornerRadius": 18, "selectionColor": "#0A84FF73" }
```

- Colours, as `#RRGGBB` or with transparency `#RRGGBBAA`: `backgroundColor` (without it the list is glass), `borderColor`, `textColor`, `subTextColor`, `queryColor`, `placeholderColor`, `selectionColor`.
- Sizes in points: `borderWidth`, `cornerRadius`, and for the list `textSize`, `subTextSize`, `querySize`.

## Views and the key panel

A view shows a few commands of your choice. With `"presenter": "keyPanel"` it is a panel of icons, where one key runs a command and the app you work in stays in front. In `settings.json`:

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

and a key for it in `keybindings.json`:

```json
{ "key": "ctrl+alt+s", "command": "quickOpen", "args": { "picker": "sound" }, "global": true }
```

`mnemonic` is the letter; without one a free letter is chosen. `"after": "stay"` keeps the panel open, and `"repeat"` runs the command again while its key is held. Without `presenter` a view is a list. Media: Show Controls and Window: Show Controls are views that come with the launcher.

The home panel shows views as tiles: one key goes down to a view, escape or backspace goes up again. Open it with View: Show Home Panel or a key of your own, and choose its tiles in `settings.json`:

```json
"pickers": {
    "home": {
        "commands": [
            { "picker": "media.controls", "mnemonic": "m" },
            { "picker": "sound", "title": "Sound", "mnemonic": "s" },
            { "command": "system.lockScreen", "mnemonic": "l" }
        ]
    }
}
```

## Keys in a row

A key in `keybindings.json` can go on with letters or digits. After the first key a small guide along the lower edge shows what can follow:

```json
{ "key": "ctrl+alt+k h", "command": "workbench.showHome", "global": true },
{ "key": "ctrl+alt+k m p", "command": "media.playPause", "global": true },
{ "key": "ctrl+alt+k m n", "command": "media.nextTrack", "global": true },
{ "key": "ctrl+alt+k r", "command": "quickOpen", "args": { "query": "recent " }, "global": true }
```

The guide is drawn after 0.2 seconds (`quickOpen.guideDelay`), but its keys work at once: if you know them, you see nothing. Name a group of keys in `settings.json`:

```json
"quickOpen.keyGroups": { "ctrl+alt+k m": { "title": "Media", "icon": { "symbol": "play" } } }
```

An arrow on a tile leads to another panel, and a pin keeps the panel open.

## Other Spoons

Each action that another loaded Spoon exports in `bindings` is a row. A Spoon without `bindings` gets rows through the setting `spoons.methods`:

```json
"spoons.methods": [
    { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] }
]
```

The contract between the kernel and its plugins is in [`devdocs/design.md`](devdocs/design.md). The work plan is in [`ROADMAP.md`](ROADMAP.md).

## Credits

The shape is [Visual Studio Code](https://github.com/microsoft/vscode)'s. The panels owe much to [MenuHammer](https://github.com/FryJay/MenuHammer), [Spacemacs](https://github.com/syl20bnr/spacemacs) and [which-key](https://github.com/folke/which-key.nvim), and matching is [fzf](https://github.com/junegunn/fzf)'s, through [fzf-for-js](https://github.com/ajitid/fzf-for-js). [`PRIOR_ART.md`](PRIOR_ART.md) names every project and what came from it.

## Working on it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run lint        # spoon.json and the JavaScript
npm test            # the kernel and the plugins against a fake host
npm run typecheck   # the Spoon against Hammerspoon 2's API
npm run build       # the Spoon's init.d.ts
```

The repository is made from [Spoons2Template](https://github.com/Hammerspoon/Spoons2Template); its tooling generates the list below and the docs site.

<!-- BEGIN SPOONS: generated by tools/generate-readme.js, so don't edit between these markers -->

## The Spoons

📖 **[Read the documentation for all of these Spoons](https://saemeon.github.io/CommandLayer.spoon2/)**: every setting, hotkey action and method, with examples.

| Spoon | Version | What it does |
| --- | --- | --- |
| [CommandLayer](#commandlayer) | 0.31.0 | A keyboard launcher shaped like VS Code's command palette: apps, files, windows, tabs, menu items and commands. |

### CommandLayer

A keyboard launcher shaped like VS Code's command palette.

Commands run by id, `when` clauses over context keys, `settings.json` and
`keybindings.json`, and pickers with prefixes. The launcher dispatches to tools that
exist: macOS, other Spoons and command line tools.

Your files are in `userDir`: `settings.json`, `keybindings.json`, `sites/` and `plugins/`. The
launcher reads them, shows mistakes in one alert, and loads them again when you save.
A change to a plugin needs a reload of Hammerspoon.

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    hotkeys: "default",
    start: true,
})

// or, with your files in another folder:
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    config: { userDir: "~/dotfiles/commandlayer" },
    hotkeys: { enter: [["cmd"], "space"] },
    start: true,
})
```

[Documentation](https://saemeon.github.io/CommandLayer.spoon2/CommandLayer.html) · [Source](CommandLayer.spoon2) · Needs Hammerspoon 2 2.0.1 or later

<!-- END SPOONS -->
