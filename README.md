# Command Layer

A keyboard launcher for macOS, built on [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2).

![Command shift P lists the commands, command P the files and command R what is recent; then a sum, the prefixes and the Window list](assets/launcher.gif)

It opens apps, files, windows and browser tabs, and runs commands, from one text field: press a key, type a few letters, press return. It is inspired by VS Code's command palette, with similar keys, prefixes and settings files.

I built it for myself, to replace existing launchers with one whose functions and coverage I can freely configure and extend.

## What it does

- **Apps and windows**: open and quit apps, go to a window, move it to a half, a third or the next screen, change desktops.
- **Files and projects**: find, preview, rename and compress files, open the latest download or a recent project, search text in a folder, open notes in Obsidian, find papers in Zotero.
- **Browser**: open tabs, bookmarks and history, search the web, download a video.
- **Menu items**: run any menu item of the app in front.
- **Developer tools**: git and GitHub, SSH hosts, tasks, Docker containers, Homebrew, Python tools, sessions of Claude Code.
- **System**: System Settings, sound, playback, Bluetooth, screenshots, Shortcuts, processes and the ports they use.
- **Other Spoons**: every action of a Spoon you have loaded is a command here, with nothing to set up. Some of the launcher's own features are [Spoons too](#works-with-other-spoons).
- **Text**: ask Claude, ChatGPT, Gemini or Perplexity about it, translate it, format JSON, change upper and lower case, paste it without its formatting.
- **Online accounts**, off at first: your tasks in Todoist, your issues in Linear, the pages of your Notion, and channels, people and messages in Slack.
- **Small helpers**: sums, units, QR codes, a text in large letters across the screen.
- **Voice** (an experiment): say a command instead of typing it, or dictate a text.

Most of this is done by tools that are already there, such as Spotlight, ripgrep, git and the Shortcuts app. Some features need their tool installed. The [reference](docs/reference.md) lists every plugin with what it needs.

## Install

Requires Hammerspoon 2.0.1 or later; tested on 2.0.1 only. In the Hammerspoon 2 `init.js`:

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    start: true,
})
```

macOS asks for the Accessibility permission, and for each app the launcher controls, when a feature first needs it.

> [!WARNING]
> Hammerspoon then controls much of your Mac. If your `init.js` calls `hs.ipc.start()`, every program that can run the `hs2` command gets the same control, and macOS does not ask again. This includes AI agents. The launcher does not need `hs2`: leave that line out, or block `hs2` for your agents.

## Works with other Spoons

What is useful without a launcher too, I build as a Spoon of its own, in [Spoons2](https://github.com/saemeon/Spoons2). The launcher uses these when you load them, and works without them:

| Spoon | In the launcher |
| --- | --- |
| RichChooser | The list with headings, matched letters and the colours of a theme, also one for VS Code |
| KeyPanel | Lists as tiles, each with a key |
| VoiceInput | Say a command, or dictate |
| Timers | `timer ` and a time and name; Pomodoro rounds |
| ScreenEffects | Confetti, fireworks, weather |
| WiiM | The WiiM speakers in your network |
| MediaStack | Plex, qBittorrent, Radarr and Sonarr |
| KeyboardLock, AutoQuit | Lock the keyboard to clean it; quit apps you do not use |

Each is one line in your `init.js`: [how to load them](docs/configuration.md#other-spoons). Spoons by others work too, such as [TextCapture](docs/using.md#timers-text-from-the-screen-and-more) for the text in an area of the screen, and a Spoon can [bring its own lists and settings](docs/plugins.md#if-you-write-a-spoon).

## First steps

`alt+space` opens the launcher. While it is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Actions for the page, selection and window in front |
| `cmd+k` | Actions for the selected row |

Everything the launcher can do is a **command**. It is what Hammerspoon calls an action of a Spoon: it has a name, and you can give it a key. The **actions** of a row are the commands that fit it: `cmd+k` on a file offers Reveal in Finder.

A word and a space opens one list, for example `windows ` or `tabs `. Type `?` to see them all.

## How it works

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

## Status

Early version. It is the successor of [CommandLayer.spoon](https://github.com/saemeon/CommandLayer.spoon) for Hammerspoon 1, which I used for quite a while without problems. This version is written anew in JavaScript. Both were made with the help of Claude Code.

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
- **Settings** are declared by the plugins and kept in your files, which the kernel reads and checks. The settings window is a plugin too: it draws what is declared and writes your files.

[`devdocs/design.md`](devdocs/design.md) describes this in full.

## Credits

- [Visual Studio Code](https://github.com/microsoft/vscode): commands, `when` clauses, settings and keybindings.
- [MenuHammer](https://github.com/FryJay/MenuHammer), [Spacemacs](https://github.com/syl20bnr/spacemacs) and [which-key](https://github.com/folke/which-key.nvim): the tiles and the guide.
- [jsonc-parser](https://github.com/microsoft/node-jsonc-parser): reading the files with their comments.
- [Raycast](https://www.raycast.com): the layout of the settings window.
- [fzf](https://github.com/junegunn/fzf), through [fzf-for-js](https://github.com/ajitid/fzf-for-js): matching.

[`PRIOR_ART.md`](PRIOR_ART.md) has the full list.
