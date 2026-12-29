# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2).

![Command shift P lists the commands, command P the files and command R what is recent; then a sum, the prefixes and the Window list](assets/launcher.gif)

It opens apps, files, windows and browser tabs, and runs commands, from one text field: press a key, type a few letters, press return. It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

I built it for myself, to replace existing launchers with one whose functions and coverage I can freely configure and extend.

## What it does

- **Apps and windows**: open, hide and quit apps; go to an open window; move a window to a half, a third, a corner or the next screen; go to a desktop, add or remove one.
- **Files and projects**: find files, open recent projects, search text in a folder; open the result in the editor, the terminal or Finder.
- **Browser**: go to an open tab, open bookmarks and history, search the web.
- **Menu items**: run any menu item of the app in front.
- **Git and GitHub**: pull, push, change branches and clone; open repositories, pull requests and issues.
- **System**: open a page of System Settings, lock the screen, take screenshots, choose the sound device, control playback and volume, keep the Mac awake, quit processes, run Shortcuts.
- **Developer tools**: connect to SSH hosts, run tasks and Homebrew commands.
- **Calculator**: type a sum and copy the result.

Most of this is done by tools that are already there, such as Spotlight, ripgrep, git and the Shortcuts app. Some features need their tool installed.

`alt+space` opens the launcher. These keys work only while it is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Context: actions for the page, selection and window in front |
| `cmd+k` | Actions for the selected row |

These are the defaults. Change them in the [settings window](#settings-window), or in the two text files it writes: `keybindings.json` for keys, `settings.json` for everything else. A change takes effect at once. [Plugins](#write-a-plugin) add more. See [Configuration](#configuration).

The repository is set up for coding agents such as Claude Code: `AGENTS.md`, `CLAUDE.md` and `devdocs/design.md` describe the rules and the plugin contract, and the tests run without Hammerspoon. To change the launcher itself, clone the repository, give `path` instead of `source` in `init.js`, and let an agent work in the clone. Your own plugins need no clone; they go into your configuration folder.

## Who it is for

It suits people who want their launcher's configuration in text files, for example in their dotfiles, with a window to change them, and want to change or extend the launcher with JavaScript. It has no store of extensions; for that, use Raycast or Alfred.

## Status

Early version. It is the successor of [CommandLayer.spoon](https://github.com/saemeon/CommandLayer.spoon) for Hammerspoon 1, which I used for quite a while without problems. This version is written anew in JavaScript. Both were made with the help of Claude Code.

## Install

Requires Hammerspoon 2.0.1 or later; tested on 2.0.1 only. In the Hammerspoon 2 `init.js`:

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    start: true,
})
```

`alt+space` opens and closes the launcher. For another key, use the settings window (Keybindings, Root) or `keybindings.json`:

```json
{ "key": "cmd+space", "command": "quickOpen", "global": true },
{ "key": "alt+space", "command": "-quickOpen" }
```

A key given as `hotkeys: { enter: [["cmd"], "space"] }` in `init.js` works too and replaces the default.

## Permissions

macOS asks for these when a feature first needs them.

- **Accessibility**: the hotkey, windows and menu items of other apps, and keys sent to an app.
- **Automation**, per app: the browser (tabs), Finder and Terminal.

## Use

Without a prefix, the launcher searches apps, commands and other sources together. A prefix opens one list. Lists are also found by name.

| Prefix | List |
| --- | --- |
| `>` | Commands |
| `?` | List of prefixes |
| `files ` | Files |
| `windows ` | Open windows |
| `spaces ` | Desktops and fullscreen apps |
| `tabs `, `bookmarks `, `history ` | Browser tabs, bookmarks and history |
| `menus ` | Menu items of the app in front |
| `recent ` | Recent projects, tabs, windows and apps |
| `context ` | The page, selection and window in front |
| `projects ` | Projects |
| `zoxide ` | Folders from zoxide |
| `repos `, `prs `, `issues ` | GitHub repositories, pull requests and issues |
| `processes ` | Processes |
| `shortcuts ` | Shortcuts of the Shortcuts app |
| `systemsettings ` | Panes of System Settings |
| `spoons ` | Actions of other Spoons |
| `icons ` | Icon names for plugins |
| `awake ` | Keep awake |
| `brew install `, `brew search `, `brew info ` | Homebrew |

## Configuration

The files are in `~/.config/Hammerspoon2/commandlayer/`, or in the folder set as `userDir`.

- `settings.json`: settings as in VS Code, for example `"quickOpen.iconTheme": "codicons"`. `"$schema": "./settings.schema.json"` turns on completion in an editor.
- `keybindings.json`: a list of `{ "key", "command", "args", "when" }`. An entry whose command starts with `-` removes a default key.
- `sites/*.jsonc`: commands for one web page, `{ "name", "match", "commands": [{ "title", "keys" or "js" }] }`; `match` is a regular expression on the URL.
- `plugins/`: your own plugins, one file each.

The launcher reloads the files when they are saved and shows mistakes in one alert. A change to a plugin needs a reload of Hammerspoon.

## Settings window

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](assets/settings.png)

"Open Settings", in the launcher or the menu bar, opens it. It needs macOS 26 or later.

| Page | What is on it |
|---|---|
| Changed | Everything you have changed |
| Quick Open | The settings of the launcher itself |
| Keybindings | Every key, with what it runs and when it works. Click a row to add or remove its keys |
| Lists | For each list: its keys, sources, prefix, order and what comes first. New lists are made here |
| Plugins | For each plugin: its switch, its settings, its lists and the keys of its commands |

- The search covers settings, keys, lists and plugins. A blue bar marks what you changed; Reset puts the default back.
- "Set Keybinding…", in the actions of a row (`cmd+k`), opens the window at that row.
- An entry of a list, such as a link or a shell command, is one row. Click it to edit it.
- A mistake in your files is counted at the top and shown at its setting.

The window has no settings of its own. It reads what the launcher and the plugins declare, shows what `settings.json` and `keybindings.json` say, and writes your change into those files:

- Only the changed value is written. Your comments, order and layout stay. A value set back to its default is taken out.
- A file with a mistake is not written. The window says so until the mistake is solved.
- You can edit the files by hand at any time; the window shows it.

Your own plugins get a page too. See [Settings of a plugin](#settings-of-a-plugin).

## Menu bar

An item in the menu bar opens the launcher, its settings and your files, shows problems and reloads. Its sign changes when one of your files has a mistake. `"menubar.enabled": false` removes it; `menubar.commands` sets its entries: a command's id, `{ "command", "title", "args" }`, or `"-"` for a line.

## Style

`quickOpen.style` in `settings.json` applies to all lists. All fields are optional.

```json
"quickOpen.style": { "borderColor": "#FF9500", "borderWidth": 1.5, "cornerRadius": 18, "selectionColor": "#0A84FF73" }
```

- Colours, as `#RRGGBB` or with transparency `#RRGGBBAA`: `backgroundColor` (without it the list is glass), `borderColor`, `textColor`, `subTextColor`, `selectionColor`.
- Sizes in points: `borderWidth`, `cornerRadius`.

Lists with a search field are drawn by the plugin Hammerspoon Chooser, which has settings of its own:

```json
"chooser.width": 0.5,
"chooser.visibleRows": 12,
"chooser.textSize": 15
```

- `chooser.width` is a share of the screen (0.4). The others are `chooser.subTextSize`, `chooser.querySize`, `chooser.queryColor` and `chooser.placeholderColor`.
- Tiles are drawn by the plugins Key Panel and Key Guide. When one is off, its lists are drawn with a search field.

## Lists and their order

A list has a name and, usually, a prefix. `pickers` in `settings.json` changes a list or adds one:

```json
"pickers": {
    "root": {
        "sections": [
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

- `root` is the list without a prefix. `sections`: what comes first while nothing is typed; the rest follows. The source has to be part of the list.
- `"without": ["appmenus", "git.init"]` leaves a source, a command or another list out of a list. In the settings window these are switches.
- `work` is a new list with the rows of two sources. With `"order": "given"` they stay in the order of `sources` while nothing is typed; without it, what is used often comes first.
- Typed text always orders the rows by match.

Sources for this include `apps`, `apps.recent`, `browser.tabs`, `browser.bookmarks`, `commands`, `files.recent`, `projects`, `ssh`, `windows` and `zoxide`. New kinds of rows come from a [plugin](#write-a-plugin).

## Lists of commands

`commands` gives a list a fixed set of commands. With `"presenter": "keyPanel"` they are drawn as tiles, and one key runs a command. The tiles do not take the focus from the app in front. In `settings.json`:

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

- `mnemonic`: the letter. If omitted, a free letter is used.
- `"after": "stay"`: the list stays open.
- `"repeat"`: the command repeats while its key is held.

Two such lists are included: Media: Show Controls and Window: Show Controls.

The Home list (View: Show Home) shows other lists as tiles. A key opens a list; escape or backspace goes back. Its tiles are set in `settings.json`:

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

## Key sequences

A key in `keybindings.json` can be followed by letters or digits. After the first key, a guide at the lower edge of the screen lists the keys that can follow:

```json
{ "key": "ctrl+alt+k h", "command": "workbench.showHome", "global": true },
{ "key": "ctrl+alt+k m p", "command": "media.playPause", "global": true },
{ "key": "ctrl+alt+k m n", "command": "media.nextTrack", "global": true },
{ "key": "ctrl+alt+k r", "command": "quickOpen", "args": { "query": "recent " }, "global": true }
```

The guide appears after 0.2 seconds (`quickOpen.guideDelay`); the keys work before that. A group of keys gets a name in `settings.json`:

```json
"quickOpen.keyGroups": { "ctrl+alt+k m": { "title": "Media", "icon": { "symbol": "play" } } }
```

In the guide and in tiles, an arrow marks one that opens another list, and a pin marks one that keeps the list open.

## Other Spoons

The actions that a loaded Spoon exports in `bindings` are listed under `spoons `. For a Spoon without `bindings`, use the setting `spoons.methods`:

```json
"spoons.methods": [
    { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] }
]
```

## Write a plugin

A plugin is one JavaScript file in the `plugins/` folder of your configuration. This one lists the Markdown files of a folder under the prefix `notes ` and opens the one you pick. Save it as `~/.config/Hammerspoon2/commandlayer/plugins/notes.js` and reload Hammerspoon.

```js
module.exports = (cl) => {
    const folder = () => cl.host.expand(cl.setting("folder"))
    return {
        name: "notes",
        displayName: "Notes",
        description: "Lists the notes of a folder.",
        configuration: {
            folder: { type: "string", default: "~/Notes", description: "The folder with the notes." },
        },
        pickers: [{ name: "notes", title: "Notes", prefix: "notes ", placeholder: "Open a note" }],
        sources: {
            notes: {
                mode: "list",
                pickers: ["notes"],
                rows: () => cl.host.fs.list(folder()).filter((name) => name.endsWith(".md")).map((name) => {
                    const path = `${folder()}/${name}`
                    return { kind: "file", id: path, path, label: name, icon: { file: path }, command: "files.open" }
                }),
            },
        },
        commands: [
            { id: "notes.openFolder", title: "Open Folder", category: "Notes", run: () => { cl.host.open(folder()) } },
        ],
    }
}
```

- The rows have the kind `file`, so `cmd+k` offers the file actions on them, such as Copy Path and Reveal in Finder.
- `"notes.folder"` in `settings.json` sets another folder.
- A mistake in the plugin is shown in an alert.

### Settings of a plugin

`configuration` declares the settings of a plugin. The setting `folder` of the plugin `notes` is `"notes.folder"` in `settings.json`, and `cl.setting("folder")` reads it. The declaration also gives the control in the settings window, the check of the file and the completion in an editor:

```js
configuration: {
    folder: { type: "string", default: "~/Notes", description: "The folder with the notes." },
    newestFirst: { type: "boolean", default: true, description: "Shows the newest note first." },
    most: { type: "integer", default: 50, minimum: 1, description: "How many notes are shown." },
    openWith: { type: "string", default: "editor", enum: ["editor", "terminal"], description: "What opens a note." },
    templates: {
        type: "array", default: [], description: "Texts to start a note with.",
        items: {
            type: "object", required: ["title"],
            properties: {
                title: { type: "string", description: "The name of the template." },
                text: { type: "string", editPresentation: "multilineText", description: "What the note starts with." },
            },
        },
    },
},
```

This gives a text field, a switch, a number field, a menu, and a list of entries with a form for each. The words are those of VS Code's settings (JSON Schema). Only `type` is required; a list or an object that does not say what it holds is shown, and changed in the file. All forms are in [`devdocs/design.md`](devdocs/design.md#settings-of-a-plugin).

The fields are described in [`devdocs/design.md`](devdocs/design.md#reference). The plugins in [`CommandLayer.spoon2/plugins`](CommandLayer.spoon2/plugins) are further examples.

## Under the hood

Where macOS, an app, another Spoon or a command line tool already does a job, a plugin calls it. Otherwise the plugin has its own code; the window layouts are an example.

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

- The **kernel** matches the typed text, asks the plugins for rows and runs commands by id.
- A **plugin** is one JavaScript file that declares commands, sources, lists and keys.
- The **presenter** draws the rows and reports the pick. It is a plugin and can be replaced.

The contract between the kernel and its plugins is in [`devdocs/design.md`](devdocs/design.md).

## Credits

- [Visual Studio Code](https://github.com/microsoft/vscode): commands, `when` clauses, settings and keybindings.
- [MenuHammer](https://github.com/FryJay/MenuHammer), [Spacemacs](https://github.com/syl20bnr/spacemacs) and [which-key](https://github.com/folke/which-key.nvim): the tiles and the guide.
- [jsonc-parser](https://github.com/microsoft/node-jsonc-parser): reading the files with their comments.
- [Raycast](https://www.raycast.com): the layout of the settings window.
- [fzf](https://github.com/junegunn/fzf), through [fzf-for-js](https://github.com/ajitid/fzf-for-js): matching.

[`PRIOR_ART.md`](PRIOR_ART.md) has the full list.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md).

<!-- BEGIN SPOONS: generated by tools/generate-readme.js, so don't edit between these markers -->

## The Spoons

📖 **[Read the documentation for all of these Spoons](https://saemeon.github.io/CommandLayer.spoon2/)**: every setting, hotkey action and method, with examples.

| Spoon | Version | What it does |
| --- | --- | --- |
| [CommandLayer](#commandlayer) | 0.60.0 | A keyboard launcher shaped like VS Code's command palette: apps, files, windows, tabs, menu items and commands. |

### CommandLayer

A keyboard launcher shaped like VS Code's command palette.

Commands run by id, `when` clauses over context keys, `settings.json` and
`keybindings.json`, and lists with prefixes. The launcher dispatches to tools that
exist: macOS, other Spoons and command line tools.

Your files are in `userDir`: `settings.json`, `keybindings.json`, `sites/` and `plugins/`. The
launcher reads them, shows mistakes in one alert, and loads them again when you save.
A change to a plugin needs a reload of Hammerspoon.

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    start: true,
})

// or, with your files in another folder and the launcher's key set here:
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    config: { userDir: "~/dotfiles/commandlayer" },
    hotkeys: { enter: [["cmd"], "space"] },
    start: true,
})
```

[Documentation](https://saemeon.github.io/CommandLayer.spoon2/CommandLayer.html) · [Source](CommandLayer.spoon2) · Needs Hammerspoon 2 2.0.1 or later

<!-- END SPOONS -->
