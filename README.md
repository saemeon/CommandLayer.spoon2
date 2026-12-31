# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2).

![Command shift P lists the commands, command P the files and command R what is recent; then a sum, the prefixes and the Window list](assets/launcher.gif)

It opens apps, files, windows and browser tabs, and runs commands. There are two ways to use it, and both reach the same commands:

- **Keyboard**: press a key, type a few letters, press return.
- **Voice**: hold a key and say it: "open Safari", "project wiki", "put this window on the left". Or dictate a text into any app. Your voice stays on your Mac.

Voice is an experiment. It needs macOS 26, the Spoon VoiceInput and a key that you choose: [how to set it up](docs/using.md#voice).

It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

## Why

I wanted a launcher that is mine: one that I can configure as I want, and that replaces the existing launchers for me. It should let others do the same.

So everything is open to change: the lists, the keys, the look and the commands. What is missing can be added freely, as a plugin of a few lines. With the help of AI that is easy today: describe what you want, and let a coding agent [write the plugin](docs/plugins.md).

## What it does

It is one place to start things from. You type what you want, and the launcher finds it. What you pick can lead further: a file can be moved, a project opened, a text translated. It covers:

- **Apps, windows and desktops**, and the menu items of the app in front
- **Files, folders and projects**
- **Notes and papers**: Apple's Notes, Obsidian, Zotero
- **Web**: tabs, bookmarks, history, search and your own links
- **Text**: change, translate, read aloud, copy from the screen
- **Sums, dates and tasks**
- **AI**: ask Claude, ChatGPT, Gemini or Perplexity
- **Work with others**: AirDrop, email, Slack, Linear, Notion
- **Developer tools**: git, GitHub, VS Code, Docker, SSH, Homebrew
- **The Mac**: settings, sound, Bluetooth, playback, screenshots
- **Your own scripts**, shortcuts and Spoons

It does little of the work itself. It hands over to tools that are already there, such as Spotlight, git, your browser or the Shortcuts app. So it can do what your tools can, and you can add your own.

**It works with other Spoons**, the extensions of Hammerspoon: the actions of every Spoon you load are commands here too, with nothing to set up. A Spoon can also [bring its own lists and settings](docs/plugins.md#if-you-write-a-spoon).

<details>
<summary><b>Detailed list</b>, by topic: 96 plugins</summary>

Some need their tool, an account or [a Spoon](docs/configuration.md#other-spoons), and say so. Each one can be switched off.

**Apps, windows and desktops**

- [Applications](docs/reference.md#applications): open, switch to, hide or quit an app
- [Windows](docs/reference.md#windows): go to a window; halves, thirds, corners, next screen, your own layouts
- [Spaces](docs/reference.md#spaces): go to a desktop, add or remove one
- [App Menus](docs/reference.md#app-menus): run any menu item of the app in front
- [Displays](docs/reference.md#displays): resolution, brightness and the main display
- [yabai](docs/reference.md#yabai): the spaces of this window manager

**Files, folders and projects**

- [Files](docs/reference.md#files): find, open, preview, move, rename and compress; recent files and downloads
- [Text Search](docs/reference.md#text-search): search the text of all files in a folder
- [Projects](docs/reference.md#projects): open a recent project or a git repository
- [zoxide](docs/reference.md#zoxide): the folders you visit most
- [Images](docs/reference.md#images): resize, convert and rotate pictures

**Notes and papers**

- [Notes](docs/reference.md#notes): find a note of Apple's Notes, or make one
- [Obsidian](docs/reference.md#obsidian): find notes, make one, add to the daily note
- [Zotero](docs/reference.md#zotero): find a paper, open its PDF, copy its citation

**Web**

- [Browser](docs/reference.md#browser): tabs, bookmarks, history, addresses and web search
- [Quicklinks](docs/reference.md#quicklinks): your own links, also with a text you type
- [Site Commands](docs/reference.md#site-commands): commands of your own for single web pages
- [Web View](docs/reference.md#web-view): a page or a file in a small window
- [IMDb](docs/reference.md#imdb): search for a film, a series or a person
- [yt-dlp](docs/reference.md#yt-dlp): download the video of the page in front, or its sound

**Text**

- [Selected Text](docs/reference.md#selected-text): look it up, search for it, copy it
- [Text](docs/reference.md#text): JSON, upper and lower case, Base64, hashes; paste without formatting
- [Translate](docs/reference.md#translate): on this Mac
- [TextCapture](docs/reference.md#textcapture): copy the text in an area of the screen
- [Say](docs/reference.md#say): read a text aloud
- [Large Type](docs/reference.md#large-type): a text in large letters across the screen
- [QR Code](docs/reference.md#qr-code): a text or a link to scan with a phone
- [Maccy](docs/reference.md#maccy): the clipboard history of this app
- [Snippets](docs/reference.md#snippets): Raycast's snippets

**Sums, dates and tasks**

- [Calculator](docs/reference.md#calculator): sums as you type
- [Units and Currencies](docs/reference.md#units-and-currencies): `5 miles to km`, `20 usd to chf`
- [Calendar](docs/reference.md#calendar): next events, join a video call, add a reminder
- [Todoist](docs/reference.md#todoist): today's tasks, complete one, add one

**AI**

- [Claude](docs/reference.md#claude): ask it about a text; go to a session of Claude Code
- [ChatGPT](docs/reference.md#chatgpt): ask it about a text
- [Gemini](docs/reference.md#gemini): ask it about a text
- [Perplexity](docs/reference.md#perplexity): ask it about a text
- [Apple's Language Model](docs/reference.md#apples-language-model): describe a command in your own words

**Work with others**

- [Share](docs/reference.md#share): AirDrop and email, for files, links and text
- [Slack](docs/reference.md#slack): channels, people and messages
- [Linear](docs/reference.md#linear): your issues, and search in all
- [Notion](docs/reference.md#notion): pages and databases by title

**Developer tools**

- [Git](docs/reference.md#git): clone, pull, push, branches and stashes
- [GitHub](docs/reference.md#github): repositories, pull requests and issues
- [lazygit](docs/reference.md#lazygit): open a folder in it
- [VS Code](docs/reference.md#vs-code): run its commands from any app
- [VS Code Bridge](docs/reference.md#vs-code-bridge): run any of its commands by id
- [Editor](docs/reference.md#editor): open files and folders in the editor you use
- [Terminal](docs/reference.md#terminal): open folders and run commands in the terminal you use
- [WezTerm](docs/reference.md#wezterm): go to a pane
- [Tasks](docs/reference.md#tasks): your tasks, and those of a project, in VS Code's format
- [SSH Hosts](docs/reference.md#ssh-hosts): connect in the terminal or the editor
- [Docker](docs/reference.md#docker): start, stop and remove containers, logs, a shell
- [Homebrew](docs/reference.md#homebrew): install, search, update
- [uv](docs/reference.md#uv): Python tools, versions and packages
- [DuckDB](docs/reference.md#duckdb): columns and first rows of a CSV, Parquet or JSON file
- [tldr](docs/reference.md#tldr): short examples for a command line tool
- [Processes](docs/reference.md#processes): quit a process, see which program has a port

**The Mac**

- [System](docs/reference.md#system): lock, restart, empty the trash, eject disks, screenshots
- [System Settings](docs/reference.md#system-settings): open any page
- [Media](docs/reference.md#media): play, pause, skip and volume
- [Audio Devices](docs/reference.md#audio-devices): choose speaker and microphone, mute
- [Bluetooth](docs/reference.md#bluetooth): connect and disconnect devices
- [Keep Awake](docs/reference.md#keep-awake): for some minutes, or until you say so
- [Keyboard Layouts](docs/reference.md#keyboard-layouts): switch the layout
- [Tailscale](docs/reference.md#tailscale): connect and disconnect

**Your own scripts**

- [Shell Commands](docs/reference.md#shell-commands): a row for a command line, or a list from what it prints
- [AppleScript](docs/reference.md#applescript): a row for a script
- [Shortcuts](docs/reference.md#shortcuts): run a shortcut of Apple's app
- [Raycast](docs/reference.md#raycast): run Raycast's commands and your script commands
- [Your Actions](docs/reference.md#your-actions): your own entries for a text, a file or a link
- [Hammerspoon](docs/reference.md#hammerspoon): reload it, open its console
- [URL Handler](docs/reference.md#url-handler): a link runs a command, for a Stream Deck or a shortcut
- [Fortune](docs/reference.md#fortune): a random saying

**The launcher itself**

- [Launcher](docs/reference.md#launcher): its lists and its key
- [Context](docs/reference.md#context): what you can do with what is in front of you
- [Favorites](docs/reference.md#favorites): rows that stay at the top
- [Aliases](docs/reference.md#aliases): short texts of your own for a row
- [Ranking](docs/reference.md#ranking): the order of the rows, by match and use
- [Run Again](docs/reference.md#run-again): the last commands with the same choices
- [Forms](docs/reference.md#forms): several questions in one window
- [Voice](docs/reference.md#voice): say a command, or dictate a text (an experiment)
- [Settings Window](docs/reference.md#settings-window): every setting, list and key
- [Menu Bar](docs/reference.md#menu-bar): a menu of commands
- [Help](docs/reference.md#help): all prefixes; type `?`
- [Welcome](docs/reference.md#welcome): permissions and missing programs, at the first start
- [RichChooser](docs/reference.md#richchooser): the list with headings and themes
- [Hammerspoon Chooser](docs/reference.md#hammerspoon-chooser): the plain list
- [Key Panel](docs/reference.md#key-panel): lists as tiles with keys
- [Key Guide](docs/reference.md#key-guide): which keys can follow
- [Codicons](docs/reference.md#codicons): VS Code's icons
- [Other Spoons](docs/reference.md#other-spoons): the actions of every Spoon you have loaded
- [Ambient Context](docs/reference.md#ambient-context): keys that depend on the clipboard or the network
- [States](docs/reference.md#states): what a command needs before it runs
- [Secure Input](docs/reference.md#secure-input): a warning when macOS blocks the launcher's key presses
- [Developer Tools](docs/reference.md#developer-tools): find what is slow or wrong in the launcher

</details>

<details>
<summary><b>Spoons that go well with it</b></summary>

These are from my collection [Spoons2](https://github.com/saemeon/Spoons2). None is needed, and each works without the launcher too. [How to load them](docs/configuration.md#other-spoons).

- KeyPanel: shows some lists as tiles, each with a key
- VoiceInput: say a command, or dictate
- Timers: `timer ` and a time and name; Pomodoro rounds
- ScreenEffects: confetti, fireworks, weather
- KeyboardLock: lock the keyboard to clean it
- AutoQuit: quit apps you do not use
- WiiM: the WiiM speakers in your network
- MediaStack: Plex, qBittorrent, Radarr and Sonarr

By others: [TextCapture](https://github.com/hugoh/TextCapture.spoon2), by hugoh, copies the text in an area of the screen.

</details>

## Quick start

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), version 2.0.1 or later (tested on 2.0.1 only).
2. Put this into its `init.js`, and reload Hammerspoon:

   ```js
   hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" })
   hs.spoons.use("CommandLayer", {
       source: "saemeon/CommandLayer.spoon2",
       start: true,
   })
   ```
3. Press `alt+space`, type a few letters, and press return.

[RichChooser](https://github.com/saemeon/Spoons2#richchooser) is another Spoon of mine. It draws the list with headings, matched letters and themes, also those for VS Code. The launcher works without it, but looks much better with it.

macOS asks for the Accessibility permission, and for each app the launcher controls, when a feature first needs it.

> [!WARNING]
> Hammerspoon then controls much of your Mac. If your `init.js` calls `hs.ipc.start()`, every program that can run the `hs2` command gets the same control, and macOS does not ask again. This includes AI agents. The launcher does not need `hs2`: leave that line out, or block `hs2` for your agents.

While the launcher is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Actions for the page, selection and window in front |
| `cmd+k` | Actions for the selected row |

Everything the launcher can do is a **command**. It is what Hammerspoon calls an action of a Spoon: it has a name, and you can give it a key. The **actions** of a row are the commands that fit it: `cmd+k` on a file offers Reveal in Finder.

A word and a space opens one list, for example `windows ` or `tabs `. Type `?` to see them all.

## Make it yours

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](assets/settings.png)

"Open Settings" in the launcher opens a window with every setting, list and key (macOS 26 or later). It writes two text files, `settings.json` and `keybindings.json`, which you can also edit by hand and keep in your dotfiles.

You can add links, shell commands, actions and lists there. For more, write a plugin: a few lines in your `init.js`, or one JavaScript file.

Pull requests with plugins are very welcome, also for apps that I do not use myself. [CONTRIBUTING](CONTRIBUTING.md) says how.

## Documentation

- [Using the launcher](docs/using.md): keys, lists, actions and permissions
- [Configuration](docs/configuration.md): the settings window, the files, and examples
- [Writing a plugin](docs/plugins.md): an example, its settings, and working with a coding agent
- [Reference](docs/reference.md): every plugin, prefix and setting

The same pages are on the [website](https://saemeon.github.io/CommandLayer.spoon2/).

## Who it is for

It suits people who want their launcher's configuration in text files, with a window to change them, and want to extend the launcher with JavaScript. It has no store of extensions; for that, use Raycast or Alfred.

## Under the hood

### From a text to a command

```text
 keyboard ─┐             ┌─ clear: it runs
           ├─▶ text ─▶ rows
    voice ─┘             └─ else: the list ─▶ your pick runs
                                              (keyboard or voice)
```

1. **You give a text**, typed or spoken.
2. **Matchers find rows for it**: commands, apps, files and what else the plugins list. Typed text has the search, which also puts them in order. A spoken sentence is matched by name first, and by Apple's language model if you switch it on.
3. **It runs, or you pick.** Typing always shows the list. A sentence that clearly names one thing runs at once.
4. **You pick** with return, or by saying "yes" or "two".

Every row is a command with an id. So a key, a list, a sentence and your own scripts all run the same things.

### The parts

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
- **Settings** are declared by the plugins and kept in your files, which the kernel reads and checks. The settings window is a plugin too: it draws what is declared and writes your files.

[`devdocs/design.md`](devdocs/design.md) describes this in full.

## About

Early version. It is the successor of [CommandLayer.spoon](https://github.com/saemeon/CommandLayer.spoon) for Hammerspoon 1, which I used for quite a while without problems. This version is written anew in JavaScript. Both were made with the help of Claude Code.

It builds on ideas and code of others:

- [Visual Studio Code](https://github.com/microsoft/vscode): commands, `when` clauses, settings and keybindings.
- [MenuHammer](https://github.com/FryJay/MenuHammer), [Spacemacs](https://github.com/syl20bnr/spacemacs) and [which-key](https://github.com/folke/which-key.nvim): the tiles and the guide.
- [jsonc-parser](https://github.com/microsoft/node-jsonc-parser): reading the files with their comments.
- [Raycast](https://www.raycast.com): the layout of the settings window.
- [fzf](https://github.com/junegunn/fzf), through [fzf-for-js](https://github.com/ajitid/fzf-for-js): matching.

[`PRIOR_ART.md`](PRIOR_ART.md) has the full list.
