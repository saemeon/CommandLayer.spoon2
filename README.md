# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2). It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

![Command shift P lists the commands, command R what is recent and command P the files; command K opens the actions of a file in a small panel; then a sum, and a command that throws confetti](assets/launcher.gif)

I wanted a launcher that is easy to configure and extend, for me and for others. It should do what other launchers do, and more.

The launcher finds commands and runs them. Plugins provide these commands, and macOS, your apps, command line tools and Spoons do the work. You can connect whatever tool you like. [Contributions are very welcome](CONTRIBUTING.md).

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

The launcher stays a launcher. It has no AI chat, clipboard history or notes of its own: a Spoon or an app does that, and the launcher opens it or lists what it keeps. [Where the limits are](docs/how-it-works.md#where-the-limits-are)

[How it works in detail](docs/how-it-works.md)

## What it does

<details>
<summary><b>Search</b> by keyboard or voice.</summary>

- **Keyboard**: open the launcher with a key and type.
- **Voice** (experimental): hold a key and say the command, or dictate a text. It needs the Spoon VoiceInput: [how to set it up](docs/using.md#voice).

</details>

<details>
<summary><b>Control</b> apps, windows, files, projects, the browser, AI, git, the settings of your Mac, and more.</summary>

Some need their tool, an account or [a Spoon](docs/configuration.md#other-spoons), and say so. A few, such as Slack and Notion, are off at first. You can switch each one on or off.

<blockquote>

<details>
<summary>Apps, windows and desktops</summary>

- [Applications](docs/reference.md#applications): open, switch to, hide or quit an app
- [Windows](docs/reference.md#windows): go to a window; halves, thirds, fourths, sixths, corners, next screen, your own layouts; save all windows and put them back
- [Desktops](docs/reference.md#desktops): go to a desktop, add or remove one
- [App Menus](docs/reference.md#app-menus): run any menu item of the app in front; the recent documents of an app
- [Displays](docs/reference.md#displays): resolution, brightness and the main display
- [yabai](docs/reference.md#yabai): the spaces of this window manager

</details>

<details>
<summary>Files, folders and projects</summary>

- [Files](docs/reference.md#files): find, open, preview, move, rename and compress; recent files and downloads; new files, also from templates
- [New](docs/reference.md#new): one list of all that makes something new, from a file to a task
- [Text Search](docs/reference.md#text-search): search the text of the files in a folder
- [Projects](docs/reference.md#projects): open a recent project or a git repository
- [zoxide](docs/reference.md#zoxide): the folders you visit most
- [Images](docs/reference.md#images): resize, convert and rotate images
- [Video](docs/reference.md#video): make a GIF, make a video smaller
- [Collection](docs/reference.md#collection): collect files from several folders, then act on all
- [Open and Save Dialogs](docs/reference.md#open-and-save-dialogs) (experimental): go to a folder in the dialog in front
- [PDF](docs/reference.md#pdf): split into pages, take out the text, make smaller

</details>

<details>
<summary>Notes and papers</summary>

- [Notes](docs/reference.md#notes): find a note of Apple's Notes, or make one
- [Obsidian](docs/reference.md#obsidian): find notes, make one, add to the daily note
- [Zotero](docs/reference.md#zotero): find a paper, open its PDF, copy its citation
- [Papers](docs/reference.md#papers): open a paper by its DOI or arXiv number, copy its BibTeX or reference

</details>

<details>
<summary>Web</summary>

- [Browser](docs/reference.md#browser): tabs, bookmarks, history, addresses and web search
- [Quicklinks](docs/reference.md#quicklinks): search Google Scholar, GitHub and other websites, and open your own links
- [Site Commands](docs/reference.md#site-commands): commands of your own for single web pages
- [Web View](docs/reference.md#web-view): a page or a file in a small window
- [IMDb](docs/reference.md#imdb): search for a film, a series or a person
- [yt-dlp](docs/reference.md#yt-dlp): download the video of the page in front, or its sound

</details>

<details>
<summary>Text</summary>

- [Selected Text](docs/reference.md#selected-text): look it up, search for it, copy it
- [Text](docs/reference.md#text): JSON, upper and lower case, Base64, hashes, word count, passwords; paste without formatting
- [Rewrite](docs/reference.md#rewrite): correct, improve or shorten the selected text, on this Mac
- [Translate](docs/reference.md#translate): the selected text, or `good morning in german` as you type, on this Mac
- [Text from Screen](docs/reference.md#text-from-screen): copy the text in an area of the screen
- [Read Aloud](docs/reference.md#read-aloud): the selected text, with a voice of macOS
- [Large Type](docs/reference.md#large-type): a text in large letters across the screen
- [QR Code](docs/reference.md#qr-code): a text or a link to scan with a phone
- [Maccy](docs/reference.md#maccy): find and paste what you copied before, from the app Maccy
- [Emoji](docs/reference.md#emoji): find one by its name or by what you mean
- [Snippets](docs/reference.md#snippets): paste texts of your own

</details>

<details>
<summary>Sums, dates and tasks</summary>

- [Calculator](docs/reference.md#calculator): sums as you type, also `80 + 20%`
- [Units and Currencies](docs/reference.md#units-and-currencies): `5 miles to km`, `20 usd to chf`
- [Dates and Times](docs/reference.md#dates-and-times): `today + 30 days`, `time in tokyo`, `week number`
- [Colors](docs/reference.md#colors): `#ff8800` as RGB, HSL and OKLCH, the contrast of two colours
- [Calendar](docs/reference.md#calendar): next events, the next one on top of the empty launcher, join a video call, make an event from one line, copy when you are free, list, complete and add reminders
- [Todoist](docs/reference.md#todoist): today's tasks, complete one, add one

</details>

<details>
<summary>AI</summary>

- [AI](docs/reference.md#ai): ask about the selected text, or what you type, with the service you choose
- [Claude](docs/reference.md#claude): ask it, go to a session of Claude Code
- [ChatGPT](docs/reference.md#chatgpt): ask it
- [Gemini](docs/reference.md#gemini): ask it
- [Perplexity](docs/reference.md#perplexity): ask it
- [Do What I Say](docs/reference.md#do-what-i-say): describe a command in your own words

</details>

<details>
<summary>Work with others</summary>

- [Share](docs/reference.md#share): AirDrop and email, for files, links and text
- [Slack](docs/reference.md#slack): channels, people and messages
- [Linear](docs/reference.md#linear): your issues, and search in all
- [Notion](docs/reference.md#notion): pages and databases by title

</details>

<details>
<summary>Developer tools</summary>

- [Git](docs/reference.md#git): clone, pull, push, branches and stashes
- [GitHub](docs/reference.md#github): repositories, pull requests and issues
- [lazygit](docs/reference.md#lazygit): open a folder in it
- [VS Code](docs/reference.md#vs-code): open files and folders in it, and run its commands while it is in front
- [VS Code Bridge](docs/reference.md#vs-code-bridge): run any of its commands by id
- [Editor](docs/reference.md#editor): open files and folders in the editor you use
- [Terminal](docs/reference.md#terminal): open folders and run commands in the terminal you use
- [WezTerm](docs/reference.md#wezterm): go to a pane
- [Zellij](docs/reference.md#zellij): go to a session, make, kill and delete one
- [Tasks](docs/reference.md#tasks): your tasks, and those of a project, in VS Code's format
- [SSH Hosts](docs/reference.md#ssh-hosts): connect in the terminal or the editor
- [Docker](docs/reference.md#docker): start, stop and remove containers, logs, a shell
- [Homebrew](docs/reference.md#homebrew): install, search, update
- [uv](docs/reference.md#uv): Python tools, versions and packages
- [DuckDB](docs/reference.md#duckdb): columns and first rows of a CSV, Parquet or JSON file
- [tldr](docs/reference.md#tldr): short examples for a command line tool
- [Processes](docs/reference.md#processes): quit a process, see which program has a port

</details>

<details>
<summary>The Mac</summary>

- [System](docs/reference.md#system): lock, restart, empty the trash, eject disks
- [Screenshots](docs/reference.md#screenshots): take one, find one by its picture, paste the latest
- [System Settings](docs/reference.md#system-settings): open any page
- [Media](docs/reference.md#media): play, pause, skip and volume
- [Audio Devices](docs/reference.md#audio-devices): choose speaker and microphone, mute all microphones
- [Bluetooth](docs/reference.md#bluetooth): connect and disconnect devices
- [Keep Awake](docs/reference.md#keep-awake): for some minutes, or until you say so
- [Keyboard Layouts](docs/reference.md#keyboard-layouts): switch the layout
- [Tailscale](docs/reference.md#tailscale): connect and disconnect
- [VPN](docs/reference.md#vpn): connect and disconnect the other VPN connections
- [My IP](docs/reference.md#my-ip): copy the local or the public address

</details>

<details>
<summary>Your own scripts</summary>

- [Shell Commands](docs/reference.md#shell-commands): a row for a command line, or a list from what it prints
- [AppleScript](docs/reference.md#applescript): a row for a script
- [Shortcuts](docs/reference.md#shortcuts): run a shortcut of Apple's app
- [Raycast](docs/reference.md#raycast): run Raycast's commands and your script commands
- [Your Actions](docs/reference.md#your-actions): your own actions for a text, a file or a link
- [Hammerspoon](docs/reference.md#hammerspoon): reload it, open its console
- [URL Handler](docs/reference.md#url-handler): a link runs a command, for a Stream Deck or a shortcut
- [Fortune](docs/reference.md#fortune): a random saying

</details>

<details>
<summary>The launcher itself</summary>

- [Launcher](docs/reference.md#launcher): its lists and its key
- [Context](docs/reference.md#context): what you can do with what is in front of you
- [Favorites](docs/reference.md#favorites): rows that stay at the top
- [Aliases](docs/reference.md#aliases): short names of your own, such as ff for Firefox
- [Ranking](docs/reference.md#ranking): the order of the rows, by match and use
- [Run Again](docs/reference.md#run-again): the last commands with the same choices
- [Forms](docs/reference.md#forms): several questions in one window
- [Voice](docs/reference.md#voice): say a command, or dictate a text (an experiment)
- [Settings Window](docs/reference.md#settings-window): every setting, list and key
- [Menu Bar](docs/reference.md#menu-bar): a menu of commands
- [Help](docs/reference.md#help): all lists; type `?`
- [Welcome](docs/reference.md#welcome): permissions and missing programs, at the first start
- [RichChooser](docs/reference.md#richchooser): the list with headings and themes
- [Hammerspoon Chooser](docs/reference.md#hammerspoon-chooser): the plain list
- [Key Panel](docs/reference.md#key-panel): the media controls as tiles with keys
- [Codicons](docs/reference.md#codicons): VS Code's icons
- [Other Spoons](docs/reference.md#other-spoons): the actions of every Spoon you have loaded
- [Find Spoons](docs/reference.md#find-spoons): the Spoons that others have made
- [Ambient Context](docs/reference.md#ambient-context): keys that depend on the clipboard or the network
- [States](docs/reference.md#states): what is on or off, such as a VPN, and a switch for it
- [Secure Input](docs/reference.md#secure-input): a warning when macOS blocks the launcher's key presses
- [Developer Tools](docs/reference.md#developer-tools): find what is slow or wrong in the launcher

</details>

<details>
<summary>Spoons</summary>

These are from [Spoons2](https://github.com/saemeon/Spoons2). The launcher runs without them. [How to load them](docs/configuration.md#other-spoons).

- KeyPanel: shows the media controls as tiles, each with a key
- VoiceInput: say a command, or dictate
- Timers: `timer ` and a time and name; Pomodoro rounds
- ScreenEffects: confetti, fireworks, weather
- KeyboardLock: lock the keyboard to clean it
- AutoQuit: quit apps you do not use
- WiiM: the WiiM speakers in your network
- MediaStack: Plex, qBittorrent, Radarr and Sonarr

By others: [TextCapture](https://github.com/hugoh/TextCapture.spoon2), by hugoh, copies the text in an area of the screen.

</details>

</blockquote>

</details>

<details>
<summary><b>Write</b> your own plugin or Spoon to extend it.</summary>

- **Write a plugin**: a JavaScript file that lists rows and commands, and calls the tool that does the work. [The guide](docs/plugins.md) starts with a complete example. A coding agent can write one from a sentence such as "write a plugin that lists my notes".
- **Add your own entries in the settings**, without a plugin: [links](docs/configuration.md#links) such as a web search, [shell commands](docs/configuration.md#shell-commands) and scripts, and [lists](docs/configuration.md#lists-from-a-command-line) made from what a command line prints.
- **Load a Spoon**: its actions become commands here by themselves. A Spoon can also [bring its own lists and settings](docs/plugins.md#if-you-write-a-spoon).

</details>

<details>
<summary><b>Configure</b> its look, the order of the rows, the keys and every list.</summary>

- **Settings**: change everything in a window ("Open Settings"), or directly in the files (`settings.json`, `keybindings.json`). Both are the same settings, and the files fit into your dotfiles.
- **Look**: choose a [layout and a theme](docs/configuration.md#a-list-drawn-by-richchooser), also one of VS Code, and set your own colours.
- **Order**: rank the rows by [how well they match, and by what you used last or most](docs/configuration.md#search-and-ranking). A plugin can bring its own ranking.
- **Keys and lists**: give any command [a key](docs/configuration.md#keys), and choose [what each list shows](docs/configuration.md#lists-and-their-order) and its prefix.

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](assets/settings.png)

</details>

![The same list in two themes: Amber in dark, and Violet in light](assets/themes.png)

A list can also be [a grid](docs/configuration.md#a-grid), for what you find by its picture. It needs the Spoon RichChooser:

<img src="assets/grid.png" alt="The list of icons as a grid: tiles with an icon and its name, six in a row, below the search field" width="560">

[Spoons2](https://github.com/saemeon/Spoons2) holds some Spoons used as building blocks and nice extensions: a richer chooser with themes, voice input, timers, screen effects and more. Each works without the launcher too.

## Quick start

This is an early version.

1. Install [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2)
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

[More](docs/using.md)

> [!WARNING]
> Hammerspoon needs the permission to control other apps, which macOS calls [System & App Protection Override](docs/using.md#permissions) (before 27.3, Device Control and Data Access). With it, Hammerspoon controls much of your Mac. If your `init.js` calls `hs.ipc.start()`, every program that can run the `hs2` command gets the same control, and macOS does not ask again. This includes AI agents. The launcher does not need `hs2`: leave that line out, or block `hs2` for your agents. There is [a limited way](docs/events.md#from-the-command-line-and-with-an-agent) for them to run the commands you choose.

## Documentation

- [How it works](docs/how-it-works.md): the parts, and the way from a key to a finished command
- [Using the launcher](docs/using.md): permissions, keys, actions, and what each part can do
- [Configuration](docs/configuration.md): the settings window, the files, and examples
- [Using the launcher from outside](docs/events.md): commands on an event, a button on the desktop, [the command line and agents](docs/events.md#from-the-command-line-and-with-an-agent), and questions from a script
- [Writing a plugin](docs/plugins.md): an example, its settings, and working with a coding agent
- [Reference](docs/reference.md): every plugin, prefix and setting

The same pages are on the [website](https://saemeon.github.io/CommandLayer.spoon2/).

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
    plugins["<b>Plugins</b><br>define the commands<br><br>Windows → macOS<br>Tabs → Brave<br>Search In… → ripgrep<br>Git → git, lazygit<br>Help → own code<br>...<br>Presenter, ranker, icon theme"]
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

[How it works](docs/how-it-works.md) has the rules, and [`devdocs/design.md`](devdocs/design.md) every field.

</details>

## About

It builds on ideas and code of others, above all [Visual Studio Code](https://github.com/microsoft/vscode), [fzf](https://github.com/junegunn/fzf), [MenuHammer](https://github.com/FryJay/MenuHammer) and [Raycast](https://www.raycast.com): the [full list](PRIOR_ART.md).
