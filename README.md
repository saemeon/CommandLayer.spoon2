# Command Layer

A keyboard launcher for macOS on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), shaped like VS Code's command palette.

- Commands run by id, with `when` clauses over context keys.
- `settings.json` and `keybindings.json` in VS Code's shape, read from `~/.config/Hammerspoon2/commandlayer/`.
- Pickers with prefixes. A plugin is one file that declares commands, sources and pickers.
- The launcher dispatches to tools that exist: macOS, other Spoons and command line tools.

## How it works

<!-- Four drafts of the chart. The owner picks one; the others go. -->

### Draft A: the parts and what flows between them

```mermaid
flowchart LR
    you([You press a key<br>and type])
    files[/"Your files:<br>settings.json<br>keybindings.json<br>plugins/"/]

    subgraph spoon [Command Layer]
        direction TB
        kernel["Kernel<br>pickers, prefixes,<br>when clauses, ranking"]
        subgraph plugins [Plugins, one file each]
            direction TB
            sources["Sources<br>give rows"]
            commands["Commands<br>run by id"]
            presenter["Presenter<br>draws the list"]
            themes["Icon themes"]
        end
    end

    subgraph tools [What already exists]
        direction TB
        macos["macOS<br>apps, windows, menus"]
        spoons["Other Spoons"]
        cli["Command line tools"]
    end

    you --> kernel
    files --> kernel
    sources -- "rows" --> kernel
    kernel -- "view" --> presenter
    presenter -- "your pick" --> kernel
    kernel -- "runs" --> commands
    commands -- "dispatch" --> tools
```

### Draft B: one launch, step by step

```mermaid
sequenceDiagram
    actor You
    participant P as Presenter (a plugin)
    participant K as Kernel
    participant S as Sources (plugins)
    participant C as Command (a plugin)
    participant T as macOS, a Spoon or a CLI

    You->>K: alt+space
    K->>S: rows for the root picker?
    S-->>K: apps, commands, projects
    K->>P: view
    You->>P: type "files rep"
    P->>K: text
    K->>S: rows for the files picker?
    S-->>K: matching files
    K->>P: ranked rows
    You->>P: pick report.pdf
    P->>K: the row
    K->>C: run system.open with the row
    C->>T: open report.pdf
```

### Draft C: the layers

```mermaid
flowchart TB
    subgraph yours [Yours]
        direction LR
        settings["settings.json"]
        keys["keybindings.json"]
        own["plugins/ of your own"]
    end
    subgraph plugins [Plugins: everything you see]
        direction LR
        sources["Sources<br>apps, files, windows,<br>tabs, menus"]
        commands["Commands"]
        pickers["Pickers<br>and prefixes"]
        presenter["Presenter"]
        themes["Icon themes"]
    end
    subgraph core [Kernel: knows no plugin by name]
        direction LR
        match["Match and rank"]
        when["when clauses"]
        ask["Ask for arguments"]
        run["Run by id"]
    end
    subgraph host [Host: the only part that touches Hammerspoon]
        direction LR
        hs["hs.* calls"]
    end
    subgraph world [What already exists]
        direction LR
        macos["macOS"]
        spoons["Other Spoons"]
        cli["Command line tools"]
    end
    yours --> plugins
    plugins --> core
    core --> host
    host --> world
```

### Draft D: what a row is

```mermaid
flowchart LR
    typed(["You type<br>files rep"]) --> picker{"Prefix<br>files"}
    picker --> source["Source files.search<br>asks Spotlight"]
    source --> row["Row<br>kind: file<br>label: report.pdf<br>command: system.open"]
    row --> pick(["You pick it"])
    pick --> command["Command system.open<br>runs by id"]
    command --> tool["macOS opens the file"]
    row -. "cmd+k" .-> actions["Other commands<br>that take a file:<br>Reveal, Copy Path,<br>Open With"]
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
