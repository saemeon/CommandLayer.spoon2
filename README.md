# Command Layer

A keyboard launcher for macOS on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), shaped like VS Code's command palette.

- Commands run by id, with `when` clauses over context keys.
- `settings.json` and `keybindings.json` in VS Code's shape, read from `~/.config/Hammerspoon2/commandlayer/`.
- Pickers with prefixes. A plugin is one file that declares commands, sources and pickers.
- The launcher dispatches to tools that exist: macOS, other Spoons and command line tools.

## How it works

<!-- Four layouts of one chart. The owner picks one; the others go. -->

### Layout 1: a line from you to the tool

```mermaid
flowchart LR
    you(["You<br>a key, typed text"])
    presenter["Presenter<br>draws the list"]
    kernel["Kernel<br>matches, ranks,<br>runs by id"]
    sources["Sources<br>give rows"]
    commands["Commands<br>dispatch"]
    tools["macOS<br>Other Spoons<br>Command line tools"]

    you <--> presenter
    presenter <--> kernel
    kernel <--> sources
    kernel --> commands
    commands --> tools
    sources -.-> tools
```

### Layout 2: top to bottom

```mermaid
flowchart TB
    you(["You: a key, typed text"])
    files[/"Your files: settings.json, keybindings.json, plugins/"/]
    kernel["Kernel<br>pickers, prefixes, when clauses, ranking"]
    subgraph plugins [Plugins, one file each]
        direction LR
        presenter["Presenter<br>draws the list"]
        sources["Sources<br>give rows"]
        commands["Commands<br>run by id"]
        themes["Icon themes"]
        presenter ~~~ sources ~~~ commands ~~~ themes
    end
    subgraph tools [What already exists]
        direction LR
        macos["macOS"]
        spoons["Other Spoons"]
        cli["Command line tools"]
        macos ~~~ spoons ~~~ cli
    end
    you --> kernel
    files --> kernel
    kernel <--> plugins
    plugins -- "dispatch" --> tools
```

### Layout 3: the kernel in the middle

```mermaid
flowchart LR
    subgraph left [You]
        direction TB
        you(["A key,<br>typed text"])
        files[/"settings.json<br>keybindings.json<br>plugins/"/]
        you ~~~ files
    end
    kernel(("Kernel"))
    subgraph plugins [Plugins]
        direction TB
        presenter["Presenter: draws the list"]
        sources["Sources: give rows"]
        commands["Commands: run by id"]
        themes["Icon themes"]
        presenter ~~~ sources ~~~ commands ~~~ themes
    end
    subgraph tools [What already exists]
        direction TB
        macos["macOS"]
        spoons["Other Spoons"]
        cli["Command line tools"]
        macos ~~~ spoons ~~~ cli
    end
    left --> kernel
    kernel <--> plugins
    plugins -- "dispatch" --> tools
```

### Layout 4: three boxes

```mermaid
flowchart LR
    you(["You press a key<br>and type"])
    subgraph spoon [Command Layer]
        direction TB
        kernel["Kernel: matches what you type,<br>ranks rows, runs commands by id"]
        plugins["Plugins: sources, commands,<br>pickers, presenter, icon themes"]
        kernel <--> plugins
    end
    tools["What already exists:<br>macOS, other Spoons,<br>command line tools"]
    you --> spoon
    spoon -- "dispatch" --> tools
```

- The **kernel** knows no plugin, picker or kind of row by name. It matches what you type, asks the plugins for rows and runs commands by id.
- A **plugin** declares sources, commands, pickers and keys. It holds no logic that a tool already has: it dispatches.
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

Type to search apps, commands and everything else in the root. A prefix opens one picker:

| Prefix | Picker |
| --- | --- |
| `>` | Commands |
| `?` | Help: every prefix |
| `files ` | Files |
| `windows ` | Windows |
| `tabs `, `bookmarks ` | Browser tabs and bookmarks |
| `menus ` | Menu items of the app in front |
| `projects ` | Projects |
| `processes ` | Processes |
| `shortcuts ` | Shortcuts of the Shortcuts app |
| `systemsettings ` | Panes of System Settings |
| `spoons ` | Actions of your other Spoons |
| `icons ` | Icon names for plugins |
| `awake ` | Keep awake |
| `brew install `, `brew search `, `brew info ` | Homebrew |

Keys while the launcher is open:

| Key | Does |
| --- | --- |
| `cmd+k` | Shows the actions for the selected row |
| `cmd+p` | Files |
| `cmd+shift+p`, `cmd+o` | Commands |

## Your files

They are in `~/.config/Hammerspoon2/commandlayer/`, or in the folder you give as `userDir`.

- `settings.json`: settings in VS Code's shape, such as `"quickOpen.iconTheme": "codicons"`.
- `keybindings.json`: a list of `{ "key", "command", "args", "when" }`.
- `plugins/`: your own plugins, one file each.

A mistake in a file shows in one alert, and the files load again when you save.

## Other Spoons

Each action that another loaded Spoon exports in `bindings` is a row. A Spoon without `bindings` gets rows through the setting `spoons.methods`:

```json
"spoons.methods": [
    { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] }
]
```

The contract between the kernel and its plugins is in [`devdocs/design.md`](devdocs/design.md). The work plan is in [`ROADMAP.md`](ROADMAP.md).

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
| [CommandLayer](#commandlayer) | 0.9.2 | A keyboard launcher shaped like VS Code's command palette: apps, files, windows, tabs, menu items and commands. |

### CommandLayer

A keyboard launcher shaped like VS Code's command palette.

Commands run by id, `when` clauses over context keys, `settings.json` and
`keybindings.json`, and pickers with prefixes. The launcher dispatches to tools that
exist: macOS, other Spoons and command line tools.

Your files are in `userDir`: `settings.json`, `keybindings.json` and `plugins/`. The
launcher reads them, shows mistakes in one alert, and loads them again when you save.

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
