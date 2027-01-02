# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), a free app that automates macOS with JavaScript. It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

![Command shift P lists the commands, command R what is recent and command P the files; command K opens the actions of a file in a small panel; then a sum, and a command that throws confetti](assets/launcher.gif)

I wanted a launcher that is easy to configure and extend, for me and for others. It should do what other launchers do, and more.

The launcher finds commands and runs them. Plugins provide these commands, and macOS, your apps, command line tools and Spoons, the add-ons for Hammerspoon, do the work. You can connect whatever tool you like. [Contributions are very welcome](docs/write/contributing.md).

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

1. **Input.** You type or speak. A command can also have a key of its own, which goes straight to step 4.
2. **Filter and rank.** What fits your input stays. It is shown as a list, the best one first.
3. **Pick.** You choose one. `return` opens an app or a file, and runs a command. `cmd+k` shows what else you can do with it. If you speak and clearly name one thing, this step is skipped.
4. **Ask and check.** If something is missing, such as a repository, the launcher asks. If something has to be true first, such as a VPN that is on, it makes it true or says what is needed.
5. **Run.** The command is passed on to the tool that does the work: macOS, an app, a command line tool or a Spoon. Git goes to `git`, a text search to ripgrep, a sum to `bc`.

For example, you type `pull`. The list shows "Git: Pull" first. You pick it and choose a repository, and `git pull` runs in your terminal.

A new tool needs only a small plugin: about half have fewer than 100 lines. And because everything is a command, a key or a script can run it too.

The launcher stays a launcher. It has no AI chat, clipboard history or notes of its own: a Spoon or an app does that, and the launcher opens it or lists what it keeps. [Where the limits are](docs/write/how-it-works.md#where-the-limits-are)

[How it works in detail](docs/write/how-it-works.md)

## What it does

<details>
<summary><b>Search</b> by keyboard or voice.</summary>

- **Keyboard**: open the launcher with a key and type.
- **Voice** (experimental): hold a key and say the command, or dictate a text. It needs the Spoon VoiceInput: [how to set it up](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html).

</details>

**Control** your Mac, your apps and your tools, through more than 100 [plugins](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Some of them:

- [Windows](https://saemeon.github.io/CommandLayer.spoon2/plugin-windows.html): go to a window, halves and thirds, your own layouts
- [Files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html) and [Text Search](https://saemeon.github.io/CommandLayer.spoon2/plugin-grep.html): find them by name or by what they say
- [Browser](https://saemeon.github.io/CommandLayer.spoon2/plugin-browser.html): tabs, bookmarks, history and web search
- [Calendar](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html): the next event, join its call, copy when you are free
- [Calculator](https://saemeon.github.io/CommandLayer.spoon2/plugin-calculator.html), [units](https://saemeon.github.io/CommandLayer.spoon2/plugin-units.html) and [dates](https://saemeon.github.io/CommandLayer.spoon2/plugin-dates.html): the answer as you type
- [Rewrite](https://saemeon.github.io/CommandLayer.spoon2/plugin-rewrite.html) and [Translate](https://saemeon.github.io/CommandLayer.spoon2/plugin-translate.html): the selected text, on this Mac
- [Git](https://saemeon.github.io/CommandLayer.spoon2/plugin-git.html), [GitHub](https://saemeon.github.io/CommandLayer.spoon2/plugin-github.html) and [VS Code](https://saemeon.github.io/CommandLayer.spoon2/plugin-vscode.html): branches, pull requests, projects
- [AI](https://saemeon.github.io/CommandLayer.spoon2/plugin-ai.html): ask Claude, ChatGPT, Gemini or Perplexity about a text
- [Shell Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html) and [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html): your own command lines and links

[All plugins, by topic](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Some need their tool, an account or [a Spoon](docs/extensions/spoons.md#other-spoons), and say so. A few are off at first, and you can switch each one on or off.

<details>
<summary><b>Write</b> your own plugin or Spoon to extend it.</summary>

- **Write a plugin**: a JavaScript file that lists rows and commands, and calls the tool that does the work. [The guide](docs/write/plugin.md) starts with a complete example. A coding agent can write one from a sentence such as "write a plugin that lists my notes".
- **Add your own entries in the settings**, without a plugin: [links](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html#your-own-links) such as a web search, [shell commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html) and scripts, and [lists](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html#lists-from-a-command-line) made from what a command line prints.
- **Load a Spoon**: its actions become commands here by themselves. A Spoon can also [bring its own lists and settings](docs/write/spoon.md#if-you-write-a-spoon).

</details>

<details>
<summary><b>Configure</b> its look, the order of the rows, the keys and every list.</summary>

- **Settings**: change everything in a window ("Open Settings"), or directly in the files (`settings.json`, `keybindings.json`). Both are the same settings, and the files fit into your dotfiles.
- **Look**: choose a [layout and a theme](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), also one of VS Code, and set your own colours.
- **Order**: rank the rows by [how well they match, and by what you used last or most](docs/configure/search.md). A plugin can bring its own ranking.
- **Keys and lists**: give any command [a key](docs/configure/keys.md), and choose [what each list shows](docs/configure/lists.md) and its prefix.

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](assets/settings.png)

</details>

![The same list in two themes: Amber in dark, and Violet in light](assets/themes.png)

A list can also be [a grid](docs/configure/lists.md#a-grid), for what you find by its picture. It needs the Spoon RichChooser:

<img src="assets/grid.png" alt="The list of icons as a grid: tiles with an icon and its name, six in a row, below the search field" width="560">

[Spoons2](https://github.com/saemeon/Spoons2) has Spoons that go well with the launcher: a richer chooser with themes, voice input, timers, screen effects and more. Each works without the launcher too.

## Quick start

This is an early version.

You need macOS 26 or later. [Install and permissions](docs/start/install.md) has each step in detail.

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2) and open it once
2. Put this into `~/.config/Hammerspoon2/init.js`, and reload Hammerspoon:
    - Minimal setup
        ```js
        hs.spoons.use("CommandLayer", {
            source: "saemeon/CommandLayer.spoon2",
            start: true,
        })
        ```
    - Recommended setup
        ```js
        hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" }) // nicer looking chooser
        hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" }) // control the launcher by voice: ctrl+alt+v (experimental)
        hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" }) // screen effects like confetti and fireworks
        hs.spoons.use("CommandLayer", {
            source: "saemeon/CommandLayer.spoon2",
            start: true,
        })
        ```
3. Press `alt+space`, type a few letters, and press return.

Keys while the launcher is open, most of them as in VS Code:

- `cmd+shift+p`: commands by name, such as Lock Screen
- `cmd+p`: files
- `cmd+r`: what is recent
- `cmd+k`: what you can do with the highlighted row
- `tab`: select several rows
- `?`: all lists. Type the name of a list and press return to open it, such as `tabs`.

[More](docs/use/search.md)

> [!WARNING]
> Hammerspoon needs the permission to control other apps, which macOS calls [System & App Protection Override](docs/start/install.md#permissions) (Device Control and Data Access in macOS 27.0 to 27.2, and Accessibility before that). With it, Hammerspoon controls much of your Mac. If your `init.js` calls `hs.ipc.start()`, every program that can run the `hs2` command gets the same control, and macOS does not ask again. This includes AI agents. The launcher does not need `hs2`: leave that line out, or block `hs2` for your agents. There is [a limited way](docs/automate/command-line.md) for them to run the commands you choose.

## Documentation

The [website](https://saemeon.github.io/CommandLayer.spoon2/) has all of it, with a search for extensions. The same pages on GitHub:

- **Get started:** [install and permissions](docs/start/install.md)
- **Use:** [search and lists](docs/use/search.md), [actions](docs/use/actions.md), [all lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html)
- **Extensions:** [all plugins and Spoons](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), [plugins and Spoons](docs/extensions/spoons.md)
- **Configure:** [settings window and files](docs/configure/settings.md), [keys](docs/configure/keys.md), [lists](docs/configure/lists.md), [search and ranking](docs/configure/search.md), [look](docs/configure/look.md), [your own entries](docs/configure/entries.md)
- **Automate:** [events and scripts](docs/automate/events.md), [command line and agents](docs/automate/command-line.md)
- **Write your own:** [a plugin](docs/write/plugin.md), [a Spoon](docs/write/spoon.md), [how it works](docs/write/how-it-works.md), [every field](docs/write/reference.md), [contributing](docs/write/contributing.md)
- **Reference:** [the settings of the launcher](https://saemeon.github.io/CommandLayer.spoon2/reference.html), each with its default

## Under the hood

<details>
<summary><b>How a text finds its command</b></summary>

- **Typed text** has the search, which also puts the rows in order. It always shows the list.
- **A spoken sentence** is matched by name first, then by the rows of a list and by a prefix, and by Apple's language model if you switch it on. When several rows fit, the list opens, and you pick with return, or by saying "yes" or "two".
- **Picking a row** usually runs a command with an id. A key or a script can run that command too. Some rows open another list.
- **Some plugins add to the catalog while you type**, such as files and sums.

</details>

<details>
<summary><b>The parts</b></summary>

```mermaid
%%{init: {"flowchart": {"rankSpacing": 30, "nodeSpacing": 18, "padding": 10}}}%%
flowchart LR
    you(["You"])
    presenter["<b>Presenter</b><br>how it looks<br><br>Searchable list<br>Interactive panel<br>Actions for an item"]
    core["<b>Core</b><br>matches, ranks,<br>runs your choice"]
    plugins["<b>Plugins</b><br>define the commands<br><br>Windows → macOS<br>Tabs → your browser<br>Search In… → ripgrep<br>Git → git, lazygit<br>Help → own code<br>...<br>Presenter, ranker, icon theme"]
    tools["<b>External tools</b><br>do the work<br><br>macOS<br>Apps<br>Command line tools<br>Other Spoons"]

    you -- "search and<br>choose" --> presenter
    presenter -- "search text,<br>your choice" --> core
    core -- "run the<br>chosen command" --> plugins
    plugins -- "dispatch" --> tools
    presenter <-- "opens it with<br>a ranked list" --> core
    core <-- "available commands<br>and items" --> plugins
    presenter <-- "configure" --> plugins

    %% Real arrows back would reorder the boxes, so the last three hide their front heads.
    linkStyle 4,5,6 marker-end:none
```

- The **core** asks the plugins for rows, matches them with your text, has the ranker put them in order, and runs the command you pick.
- The **ranker** decides the order, by match and by what you use. It is a plugin and can be replaced.
- A **plugin** is one JavaScript file that declares commands, sources, lists and keys. Where no tool does the job, it has its own code. Window halves are an example.
- The **presenter** draws the rows and reports the pick. It is a plugin and can be replaced.
- **Settings** are declared by the plugins and kept in your files, which the core reads and checks. The settings window is a plugin too: it draws what is declared and writes your files.

[How it works](docs/write/how-it-works.md) has the rules, and the [plugin reference](docs/write/reference.md) every field.

</details>

## About

It builds on ideas and code of others, above all [Visual Studio Code](https://github.com/microsoft/vscode), [fzf](https://github.com/junegunn/fzf), [MenuHammer](https://github.com/FryJay/MenuHammer) and [Raycast](https://www.raycast.com): the [full list](PRIOR_ART.md).
