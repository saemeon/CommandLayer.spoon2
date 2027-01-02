# Search and lists

`alt+space` opens the launcher, and closes it again. Type a few letters, move with the arrow keys, and press `return` to open the highlighted row.

This page is about the launcher itself. What you can do with it, from windows to translations, comes from its [plugins](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Each has a page of its own.

## Keys

These work while the launcher is open:

| Key | What it does |
| --- | --- |
| `return` | Opens or runs the highlighted row |
| `shift+return` | The same, and keeps the launcher open |
| `cmd+return` | Does the [second thing](actions.md#the-second-action) with the row, such as showing a file in Finder |
| `cmd+k` | Shows the [commands on the row](actions.md) |
| `right`, at the end of the text | Adds the grey letters, if there are some. Otherwise the same as `cmd+k`. `left` goes back from the commands |
| `cmd+1` to `cmd+9`, `cmd+0` | Picks one of the first ten rows |
| `cmd+shift+s` | Gives each row a checkbox, to [select several](actions.md#several-rows-at-once) |
| `cmd+shift+a` | Selects every row that the list shows |
| `tab` | Adds the grey letters that follow your text |
| `escape` | Goes back one step, and closes the launcher from the first list |
| `up`, in the empty field | Brings back a text from before |
| `cmd+shift+p`, `cmd+o` | Lists the commands |
| `cmd+p` | Lists the files |
| `cmd+down`, `cmd+up` | On a folder or a file: goes into the folder, and up again |
| `cmd+y` | Quick Look of a file or a folder |
| `cmd+r` | Lists recent projects, tabs, windows and apps |
| `cmd+.` | Shows commands for the page, the selected text, the open document and the window in front |
| `cmd+shift+k` | Sends the text you typed to a command |

[You can change all of them](../configure/keys.md).

## Lists and prefixes

When you open the launcher, you see the first list. It searches apps, commands and more together. To open another list, type its name or a part of it and press `return`: `tabs` opens **Tabs**. On this page the names of lists are in bold. `?` shows all lists, and so does the page [All lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html).

![A question mark is typed, and the launcher lists its lists with their prefixes](https://saemeon.github.io/CommandLayer.spoon2/example-help-1.svg)

Four lists open as soon as you type their prefix: `>` the commands, `?` the help, `<` what you used last, and `context ` what is in front. For `context `, type the space too. The other lists have no prefix by default, so a text such as `color pick` is an ordinary search. You can [give a list a prefix](../configure/lists.md#a-prefix-of-your-own).

## Grey letters after your text

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.26 or newer, grey letters show how your text could go on. `tab` adds them, and so does `right` at the end of the text. They come for a path, such as `~/Doc` for `~/Documents/`, and for a list or a command that has a prefix. Without that Spoon `tab` does the same, and you do not see it before.

## Your last text

If you close the launcher without picking anything and open it again within 90 seconds, your text is still there. It is selected, so typing replaces it. If you close it from the commands on a row, it opens empty.

The arrow key up, in the empty field, brings back earlier texts with which you picked something, the latest first. `Clear Search History` forgets them.

## Order of the rows

Before you type, [the next event](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html) and your favourites come first, then what you used last. The other rows follow under "Other".

Once you type, the rows that match best come first. Among similar matches, what you used last is higher. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`.

Some results come from a separate search, such as files found by name. They follow after the other rows, in the order that the search gives them. Only among files do those that you opened before [come first](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html).

You can change the order:

- To find a row under another name, press `cmd+k` on it and pick `Add Search Words…`.
- To run a row without remembering it, press `cmd+k` and pick `Run without History`.
- To forget how often you used a row, press `cmd+k` on it and pick `Reset Ranking`. `Reset Ranking of Everything` does this for all rows.
- The settings for [search and ranking](../configure/search.md) have other ways to order.

## Aliases

An alias is a short text of your own, such as `ff` for Firefox. Type it, and that app or command is the first row. If the command takes a text, type the text after the alias. To set one for a command, press `cmd+k` on it and pick `Configure Command`. For an app, open the page Applications of the settings window.

![The alias ff is typed, and Firefox is the first row](https://saemeon.github.io/CommandLayer.spoon2/example-aliases-1.svg)

## When nothing matches

The launcher then offers commands that take your text, such as a web search. You can [choose which](../configure/search.md#aliases-favorites-and-fallbacks).
