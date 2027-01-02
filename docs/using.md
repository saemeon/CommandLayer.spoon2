# Using the launcher

`alt+space` opens and closes it. Type a few letters and press return.

This page explains the launcher itself. What you can do with it, from windows to translations, comes from its [plugins](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), and each has a page of its own.

The start page opens by itself once, on the very first start. It shows the permissions, the programs that are missing and the plugins you can switch on. "Welcome" opens it again. It needs macOS 26.

- [Start](#start): [Permissions](#permissions), [Programs](#programs), [Plugins that are off](#plugins-that-are-off)
- [The launcher](#the-launcher): [Lists and prefixes](#lists-and-prefixes), [Keys](#keys), [Actions](#actions), [Order of the rows](#order-of-the-rows)

## Start

### Permissions

macOS asks for most of these when a feature first needs them. It never asks for Full Disk Access: switch that on in System Settings, Privacy & Security.

- The control of other apps: their windows and menu items, the notifications on screen, and keys sent to an app. Its name depends on your macOS:
    - **System & App Protection Override** from macOS 27.3 on. There, "Accessibility" is a setting of its own for assistive technology, and the launcher does not need it. You can allow single apps only; the launcher then controls those and no others. What you allowed before 27.3 stays allowed.
    - **Device Control and Data Access** in macOS 27.0 to 27.2.
    - **Accessibility** in older versions.
- **Automation**, per app: the browser (tabs), Finder, Terminal, Notes, Calendar, and System Events (restart, shut down, log out, dark mode).
- **Files & Folders**, per folder: Downloads, Documents, Desktop and other disks, for the lists of files. A list [says so](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#when-macos-guards-a-folder) when a folder is not allowed.
- **Full Disk Access**: only for the browser's bookmarks and history.
- **Data from other apps**: only for [what you copied before](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html), which Maccy keeps.
- **Calendars** and **Reminders**: only for your events, and to list, add and complete reminders.
- For a Spoon: the **Microphone** (VoiceInput), **Screen Recording** (TextCapture), the **Local Network** (WiiM), and **Notifications** (Timers), which you give in Hammerspoon's settings. Without it a timer only plays its sound.

### Programs

Some plugins call a program, such as ripgrep or `gh`. While it is missing, their commands are at the end of the list and say what they need. Pick one to see how to install it.

### Plugins that are off

A few plugins that not many people need are switched off at first: IMDb, QR Code, Fortune, Do What I Say, Open and Save Dialogs, Todoist, Notion, Linear, Slack, VS Code Bridge and URL Handler. Switch one on in the start page ("Welcome") or in the settings window, under Plugins.

## The launcher

### Lists and prefixes

Without a prefix, the launcher searches apps, commands and more together. This is the first list. To open one list, type its name or a part of it and press return: `tabs` opens **Tabs**. On this page the names of lists are in bold. `?` shows all lists, and so does the page [Lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html).

![A question mark is typed, and the launcher lists its lists with their prefixes](https://saemeon.github.io/CommandLayer.spoon2/example-help-1.svg)

Four prefixes open a list as you type: `>` the commands, `?` the help, `recent ` what you used last, and `context ` what is in front. The last two count with the space. The other lists have none, so that a search such as `color pick` stays a search. You can [give a list a prefix](configuration.md#a-prefix-of-your-own).

Escape goes back one step, and closes the launcher from the first list. In a panel of tiles without a search field, such as the media controls, backspace does the same.

Close the launcher without a pick and open it again within 90 seconds, and your text is still there. It is selected, so typing replaces it. If you close it from the actions of a row, it opens empty.

Arrow up in the empty field brings back the texts you picked something with, the latest first. "Clear Search History" forgets them.

An alias is a short text of your own, such as `ff` for Firefox. Type it, and that app or command is the first row. Set it in the settings window, on the page of the plugin: an app's is under Applications.

![The alias ff is typed, and Firefox is the first row](https://saemeon.github.io/CommandLayer.spoon2/example-aliases-1.svg)

### Keys

These work while the launcher is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Context: actions for the page, selection, open document and window in front |
| `cmd+k` | Actions for the highlighted row |
| `tab` | Selects the row, to act on several |
| `shift+cmd+k` | Sends the text you typed to a command |
| `shift+return` | Runs the row and keeps the launcher open, to run it again |

All of them can be changed. See [Keys](configuration.md#keys).

### Actions

Everything the launcher can do is a command, such as Lock Screen. It is what Hammerspoon calls an action of a Spoon, and the actions of [other Spoons](configuration.md#other-spoons) are commands here. The actions of a row are the commands that fit it, such as Reveal in Finder for a file. Without a row, such a command takes what is in front, or asks.

`cmd+k` shows what can be done with the highlighted row: a file can be opened with another app, copied or shown in Finder; an app can be quit. "Set Keybinding…" gives a row its own key. With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.23 or newer, the actions open as a small panel beside the row. It has a search field of its own at the bottom, and escape goes back to the list. Otherwise the actions take the place of the list. What fits the kind of row comes first, and what fits any row last.

![The app Notes is found, and command K shows what can be done with it](https://saemeon.github.io/CommandLayer.spoon2/example-apps-1.svg)

`tab` selects the row and goes on to the next, and `tab` on it again takes it out. A selected row has a ✓. You can type something else in between: what you selected stays until the launcher closes. Then `cmd+k` or return shows the actions that take all of them, such as Copy, Move to… and Compress for files, Quit for apps, or Close Tab for tabs. Nothing runs before you pick one. A question that takes several answers, such as which apps to quit, works the same way, and return gives it all you selected. For files from different lists and for later, there is the [collection](https://saemeon.github.io/CommandLayer.spoon2/plugin-collection.html).

![Two files are selected with tab, and command K shows what can be done with both](https://saemeon.github.io/CommandLayer.spoon2/example-files-2.svg)

`cmd+.` does the same as `cmd+k` for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud, or ask Claude, ChatGPT, Gemini or Perplexity about it.

![The list Context shows the page, the selected text and the window in front, then the actions of the text](https://saemeon.github.io/CommandLayer.spoon2/example-context-1.svg)

`shift+cmd+k` starts with the text and finds the command after it. Type `berlin`, press the key, and a small panel opens: `Send “berlin” to…`. Search in it for what gets the text, such as Translate, a quicklink or “Brew: Install”, and press return. A command that needs something else too asks for it. One that cannot use the text, such as a volume of `berlin`, is not listed. Escape goes back to your text.

![Berlin is typed, and shift command K lists the commands that can take it](https://saemeon.github.io/CommandLayer.spoon2/example-quicklinks-2.svg)

"Add to Favorites" keeps an app, a file, a command, a list, a page of System Settings and most other rows at the top of the first list, before you type. "Remove from Favorites" takes it out again. "Move Favorite Up" and "Move Favorite Down" change the order: the list stays open on the same row, and the new order is saved when you close the launcher.

"Configure Command" opens the settings window at a command, where it has its alias, its keys and its switch. "Configure Plugin", on a command or a list, opens the page of the plugin that brings it.

You can add [tasks of your own](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), which are first among the actions.

### Order of the rows

With nothing typed, what you used last is on top, after [the next event](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html) and your favorites. So Zoom In is there again when you want to zoom once more. The rows you did not use follow under "Other".

Typed text orders the rows by match. Among similar matches, what you used last comes first. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`. What a search finds, such as files by name, comes after the other rows and keeps the order of that search. Your picks do not change it.

You can [choose another order](configuration.md#search-and-ranking). `cmd+k` and Reset Ranking forgets the use of one row, and the command "Reset Ranking of Everything" that of all.

To run a row and keep nothing of it, press `cmd+k` and pick "Run without History". It is then not under "Recently used", and your text is not kept.

A row that you search under another name: press `cmd+k` on it and pick "Add Search Words…".

When nothing matches, the launcher offers commands that take your text, such as a web search. You can [choose which](configuration.md#aliases-favorites-and-fallbacks).

