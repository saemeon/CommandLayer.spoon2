# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), a free app that automates macOS with JavaScript. It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

![Command shift P lists the commands, command R what is recent and command P the files; command K opens the commands on a file in a small panel; then a sum, and a command that throws confetti](assets/launcher.gif)

[Try it in the browser](https://saemeon.github.io/CommandLayer.spoon2/), with made-up apps and files.

The goal is a launcher with almost no restrictions. You can change its keys, its lists, its look and the order of the rows, and replace the parts that draw and order them. Add what is missing with a plugin of your own, for whatever tool you like.

The launcher finds commands and runs them. Plugins provide these commands, and macOS, your apps, command line tools and Spoons, which are packages for Hammerspoon, do the work. [Contributions are welcome](docs/write/contributing.md).

## Quick start

This is an early version.

You need macOS 26 or later. [Install and permissions](docs/start/install.md) has each step in detail.

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2) and open it once
2. Put this into the file `~/.config/Hammerspoon2/init.js`, or make the file if it is not there. Then quit Hammerspoon 2 and open it again:
    - Minimal setup
        ```js
        hs.spoons.use("CommandLayer", {
            source: "saemeon/CommandLayer.spoon2",
            start: true,
        })
        ```
    - Recommended setup
        ```js
        hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }) // a list with themes and a grid
        hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" }) // control the launcher by voice: ctrl+alt+v (experimental)
        hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" }) // screen effects like confetti and fireworks
        hs.spoons.use("CommandLayer", {
            source: "saemeon/CommandLayer.spoon2",
            start: true,
        })
        ```
3. Press `alt+space`, type a few letters, and press `return`.

> [!WARNING]
> Hammerspoon needs the permission to control other apps, which macOS calls [System & App Protection Override](docs/start/install.md#permissions) (Device Control and Data Access in macOS 27.0 to 27.2, and Accessibility before that). With it, Hammerspoon controls much of your Mac. If your `init.js` calls `hs.ipc.start()`, every program that can run the `hs2` command gets the same control, and macOS does not ask again. This includes AI agents. The launcher does not need `hs2`: leave that line out, or block `hs2` for your agents. There is [a limited way](docs/automate/command-line.md) for them to run the commands you choose.

### First keys

Keys while the launcher is open, most of them as in VS Code:

- `cmd+shift+p`: commands by name, such as `Lock Screen`
- `cmd+p`: files
- `cmd+r`: what is recent
- `cmd+k`: what you can do with the highlighted row
- `cmd+shift+s`: select several rows
- `?`: all lists. Type the name of a list and press `return` to open it, such as `tabs`.

[All keys of the open launcher](docs/use/search.md#keys)

Do you use Raycast, Alfred, Spotlight or VS Code? [Coming from another tool](docs/start/coming-from.md) says what to use here for each feature, and what is missing.

## What it does

Find and open apps, windows, files, tabs and commands, do a sum, or change the selected text. Each of these comes from an extension, and you can switch each one on or off: [all extensions, by topic](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Some need their tool, an account or [a Spoon](docs/extensions/spoons.md#load-a-spoon), and say so.

You type, or hold a key and [speak](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html), which is experimental and needs the Spoon VoiceInput. [Spoons2](https://github.com/saemeon/Spoons2) has more Spoons that go well with the launcher, such as timers and screen effects.

The launcher stays a launcher. It has no AI chat, clipboard history or notes of its own. A Spoon or an app does that, and the launcher opens it or lists what it keeps. [Where the limits are](docs/use/how-it-works.md#where-the-limits-are)

## Make it yours

- **Look**: choose a [layout and a theme](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), also one of VS Code, and set your own colours. The themes need the Spoon RichChooser.
- **Keys**: give any command [a key](docs/configure/keys.md).
- **Lists**: choose [what each list shows](docs/configure/lists.md), its prefix and [the order of its rows](docs/configure/search.md).
- **Extensions of your own**: add [links, texts and scripts](docs/configure/entries.md) in the settings, or write [a plugin](docs/write/plugin.md), which is one JavaScript file. A coding agent can write one from a sentence such as "write a plugin that lists my notes".

| Amber, dark | Violet, light |
|---|---|
| <img src="assets/theme-amber.svg" alt="A list of projects and tabs in the theme Amber in dark mode, with an orange highlight"> | <img src="assets/theme-violet.svg" alt="The same list in the theme Violet in light mode, with a violet highlight"> |

### The settings window

Change everything in a window (`Open Settings`), or directly in the files `settings.json` and `keybindings.json`. Both are the same settings, and the files fit into your dotfiles. [Profiles](docs/configure/settings.md#profiles) keep several sets, such as one for work.

![The settings window: the pages at the left, the layouts of the list as pictures, and the launcher as it is set now at the right](assets/settings.png)

### A list as a grid

A list can also be [a grid](docs/configure/lists.md#a-grid), for what you find by its picture. It needs the Spoon RichChooser:

<img src="assets/grid.svg" alt="The list of icons as a grid: tiles with an icon and its name, six in a row, below the search field" width="560">

## How it works

**Everything you do is a command**: opening an app, going to a window, opening a file or doing a sum. Most commands act on an **item**, such as an app, a window, a file or a browser tab. Plugins and Spoons provide both. Together they are the **catalog**.

```text
              plugins and Spoons
                      │
                      ▼
                   catalog
                      │
                      ▼
 type or speak ─▶ filter and rank ─▶ pick ─┐
                                           ├─▶ ask and check ─▶ run ─▶ the tool does it
 press a command's own key ────────────────┘
```

The command goes to the tool that does the work: macOS, an app, a command line tool or a Spoon. [How it works in detail](docs/use/how-it-works.md)

### An example

You type `pull`. The list shows `Git: Pull` first. You pick it and choose a repository, and `git pull` runs in your terminal. A command can also have a key of its own, which needs no list.

## Documentation

The [website](https://saemeon.github.io/CommandLayer.spoon2/) has all of it, with a search. The same pages on GitHub:

- **Get started:** [install and permissions](docs/start/install.md), [coming from Raycast, Alfred, Spotlight or VS Code](docs/start/coming-from.md), [something does not work](docs/start/problems.md), [what's new](https://saemeon.github.io/CommandLayer.spoon2/news.html)
- **Use:** [search and lists](docs/use/search.md), [commands on a row](docs/use/actions.md), [recipes](docs/use/recipes.md), [how it works](docs/use/how-it-works.md)
- **Extensions:** [all extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), [add extensions](docs/extensions/spoons.md)
- **Configure:** [settings window and files](docs/configure/settings.md), [keys](docs/configure/keys.md), [lists](docs/configure/lists.md), [search and ranking](docs/configure/search.md), [look](docs/configure/look.md), [your own entries](docs/configure/entries.md)
- **Automate:** [events and scripts](docs/automate/events.md), [command line](docs/automate/command-line.md), [for AI agents](docs/automate/agents.md)
- **Write your own:** [a plugin](docs/write/plugin.md), [more for your plugin](docs/write/more.md), [a Spoon](docs/write/spoon.md), [every field](docs/write/reference.md), [contributing](docs/write/contributing.md)
- **Reference:** [all default keys](https://saemeon.github.io/CommandLayer.spoon2/keys.html), [all lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html), [all commands](https://saemeon.github.io/CommandLayer.spoon2/commands.html), [the settings of the launcher](https://saemeon.github.io/CommandLayer.spoon2/reference.html), [the options in `init.js`](https://saemeon.github.io/CommandLayer.spoon2/CommandLayer.html)

## About

It builds on ideas and code of others, above all [Visual Studio Code](https://github.com/microsoft/vscode), [fzf](https://github.com/junegunn/fzf), [MenuHammer](https://github.com/FryJay/MenuHammer) and [Raycast](https://www.raycast.com): the [full list](PRIOR_ART.md).
