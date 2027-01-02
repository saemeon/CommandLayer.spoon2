# Search and lists

`alt+space` opens the launcher, and closes it again. Type a few letters, move with the arrow keys, and press `return` to open the highlighted row.

This page is about the launcher itself. What you can do with it, from windows to translations, comes from its [plugins](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Each has a page of its own.

## Keys

These work while the launcher is open:

| Key | What it does |
| --- | --- |
| `return` | Opens or runs the highlighted row |
| `shift+return` | The same, and keeps the launcher open |
| `cmd+k` | Shows the [actions](actions.md) of the row |
| `right`, at the end of the text | The same as `cmd+k`. `left` goes back from the actions |
| `cmd+1` to `cmd+9` | Runs one of the first nine rows |
| `cmd+shift+s` | Gives each row a checkbox, to [act on several](actions.md#several-rows-at-once) |
| `tab` | Adds the grey letters that follow your text |
| `escape` | Goes back one step, and closes the launcher from the first list |
| `up`, in the empty field | Brings back a text from before |
| `cmd+shift+p`, `cmd+o` | Lists the commands |
| `cmd+p` | Lists the files |
| `cmd+r` | Lists recent projects, tabs, windows and apps |
| `cmd+.` | Shows actions for the page, selection, open document and window in front |
| `cmd+shift+k` | Sends the text you typed to a command |

[You can change all of them](../configure/keys.md).

## Lists and prefixes

When you open the launcher, you see the first list. It searches apps, commands and more together. To open another list, type its name or a part of it and press `return`: `tabs` opens **Tabs**. On this page the names of lists are in bold. `?` shows all lists, and so does the page [All lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html).

![A question mark is typed, and the launcher lists its lists with their prefixes](https://saemeon.github.io/CommandLayer.spoon2/example-help-1.svg)

Four lists open as soon as you type their prefix: `>` the commands, `?` the help, `recent ` what you used last, and `context ` what is in front. For the last two, type the space too. The other lists have no prefix at first, so a text such as `color pick` is an ordinary search. You can [give a list a prefix](../configure/lists.md#a-prefix-of-your-own).

## Grey letters after your text

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.26 or newer, grey letters show how your text could go on. `tab` adds them. They come for a path, such as `~/Doc` for `~/Documents/`, and for a list or a command that has a prefix. Without that Spoon `tab` does the same, and you do not see it before.

## Your last text

If you close the launcher without picking anything and open it again within 90 seconds, your text is still there. It is selected, so typing replaces it. If you close it from the actions of a row, it opens empty.

The arrow key up, in the empty field, brings back earlier texts with which you picked something, the latest first. "Clear Search History" forgets them.

## Order of the rows

Before you type, [the next event](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html) and your favorites come first, then what you used last. The other rows follow under "Other".

Once you type, the rows that match best come first. Among similar matches, what you used last is higher. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`.

Some results come from a separate search, such as files found by name. They follow after the other rows, in the order that the search gives them.

You can change the order:

- To find a row under another name, press `cmd+k` on it and pick "Add Search Words…".
- To run a row without remembering it, press `cmd+k` and pick "Run without History".
- To forget how often you used a row, press `cmd+k` on it and pick "Reset Ranking". "Reset Ranking of Everything" does this for all rows.
- The settings for [search and ranking](../configure/search.md) have other ways to order.

## Aliases

An alias is a short text of your own, such as `ff` for Firefox. Type it, and that app or command is the first row. You set it in the settings window, on the page of the plugin. For an app that is Applications.

![The alias ff is typed, and Firefox is the first row](https://saemeon.github.io/CommandLayer.spoon2/example-aliases-1.svg)

## When nothing matches

The launcher then offers commands that take your text, such as a web search. You can [choose which](../configure/search.md#aliases-favorites-and-fallbacks).
