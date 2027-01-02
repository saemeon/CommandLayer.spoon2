# Search and lists

`alt+space` opens and closes it. Type a few letters and press return.

This page explains the launcher itself. What you can do with it, from windows to translations, comes from its [plugins](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), and each has a page of its own.

## Lists and prefixes

Without a prefix, the launcher searches apps, commands and more together. This is the first list. To open one list, type its name or a part of it and press return: `tabs` opens **Tabs**. On this page the names of lists are in bold. `?` shows all lists, and so does the page [Lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html).

![A question mark is typed, and the launcher lists its lists with their prefixes](https://saemeon.github.io/CommandLayer.spoon2/example-help-1.svg)

Four prefixes open a list as you type: `>` the commands, `?` the help, `recent ` what you used last, and `context ` what is in front. The last two count with the space. The other lists have none, so that a search such as `color pick` stays a search. You can [give a list a prefix](../configure/lists.md#a-prefix-of-your-own).

Escape goes back one step, and closes the launcher from the first list. In a panel of tiles without a search field, such as the media controls, backspace does the same.

Close the launcher without a pick and open it again within 90 seconds, and your text is still there. It is selected, so typing replaces it. If you close it from the actions of a row, it opens empty.

Arrow up in the empty field brings back the texts you picked something with, the latest first. "Clear Search History" forgets them.

An alias is a short text of your own, such as `ff` for Firefox. Type it, and that app or command is the first row. Set it in the settings window, on the page of the plugin: an app's is under Applications.

![The alias ff is typed, and Firefox is the first row](https://saemeon.github.io/CommandLayer.spoon2/example-aliases-1.svg)

## Keys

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

All of them can be changed. See [Keys](../configure/keys.md).

## Order of the rows

With nothing typed, what you used last is on top, after [the next event](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html) and your favorites. So Zoom In is there again when you want to zoom once more. The rows you did not use follow under "Other".

Typed text orders the rows by match. Among similar matches, what you used last comes first. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`. What a search finds, such as files by name, comes after the other rows and keeps the order of that search. Your picks do not change it.

You can [choose another order](../configure/search.md). `cmd+k` and Reset Ranking forgets the use of one row, and the command "Reset Ranking of Everything" that of all.

To run a row and keep nothing of it, press `cmd+k` and pick "Run without History". It is then not under "Recently used", and your text is not kept.

A row that you search under another name: press `cmd+k` on it and pick "Add Search Words…".

When nothing matches, the launcher offers commands that take your text, such as a web search. You can [choose which](../configure/search.md#aliases-favorites-and-fallbacks).
