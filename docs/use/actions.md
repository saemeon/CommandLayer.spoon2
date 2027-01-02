# Commands on a row

Highlight a row and press `cmd+k`, or `right` at the end of your text if no grey letters follow it, to see what you can do with it, such as `Reveal in Finder` for a file, or `Quit` for an app. Each of these is a command, so you can also find it by name or [give it a key](../configure/keys.md). It then takes what is in front of you, or asks.

The commands for this kind of row come first. Some rows also have the commands of another kind: a number those of a text, a project those of a folder, and a tab those of a link. So `cmd+k` on a sum can also show it in large letters or translate it. Those for any row are last, such as `Set Keybinding…`, which gives the row a key of its own.

![The app Notes is found, and command K shows what can be done with it](https://saemeon.github.io/CommandLayer.spoon2/example-apps-1.svg)

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.23 or newer, they open in a small panel beside the row. The search field is at the bottom of the panel, and `escape` goes back to the list. Without it, they take the place of the list.

## The second action

`cmd+return` does the second thing with some rows, without `cmd+k`. The line below the rows says what it is.

| Row | `return` | `cmd+return` |
|---|---|---|
| A file, a folder, a project or an app | Opens it | Shows it in Finder |
| A number from a sum, a unit or a date, a colour, a secret | Copies it | Puts it into the app in front |
| An emoji, a snippet | Puts it into the app in front | Copies it |

On other rows, and in a question, it is the same as `return`. You can [choose another command](../configure/keys.md#what-return-does) for it.

## Several rows at once

1. Press `cmd+shift+s`, or pick `Select Several` under `cmd+k`. Each row gets a checkbox.
2. `return` or a click selects a row, and does nothing else. The same again takes it out. You can type something else in between: what you selected stays. `cmd+shift+a` selects every row that the list shows now, so type first to select only what you look for.
3. `cmd+k` shows the commands that take all of them, such as `Copy`, `Move to…` and `Compress` for files, `Quit` for apps, or `Close Tab` for tabs. Nothing runs before you pick one. `Compress` takes only files that are in the same folder.

`escape`, or `cmd+shift+s` again, takes the checkboxes away and forgets what you selected.

After a command ran on the rows that you selected, they are no longer selected.

In a question that takes several answers, such as which apps to quit, `return` answers with the highlighted row. To answer with several, press `cmd+shift+s` on each. The checkboxes appear with the first one, and `return` or a click then answers with all that you selected.

The checkboxes need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.27 or newer. Without it, a selected row has a ✓, and the list closes and opens again at each one.

To gather files from several lists and use them later, there is the [collection](https://saemeon.github.io/CommandLayer.spoon2/plugin-collection.html).

![Two files are selected, and command K shows what can be done with both](https://saemeon.github.io/CommandLayer.spoon2/example-files-2.svg)

## What is in front of you

`cmd+.` does the same as `cmd+k` for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud, or ask Claude, ChatGPT, Gemini or Perplexity about it.

![The list Context shows the page, the selected text and the window in front, then the commands on the text](https://saemeon.github.io/CommandLayer.spoon2/example-context-1.svg)

## From a text to a command

With `cmd+shift+k` you type the text first, then pick the command. Type `berlin`, press the key, and a small panel opens: `Send “berlin” to…`. Find in it what should get the text, such as `Translate`, a quicklink or `Brew: Install`, and press `return`. If the command needs more, it asks. A command that cannot use the text is not listed. `escape` goes back to your text.

![Berlin is typed, and shift command K lists the commands that can take it](https://saemeon.github.io/CommandLayer.spoon2/example-quicklinks-2.svg)

## Favorites

Press `cmd+k` on a row and pick `Add to Favorites`. Before you type, it is then at the top of the first list. This works for apps, files, commands, lists and most other rows. `Remove from Favorites` takes it out again. `Move Favorite Up` and `Move Favorite Down` change the order: the list stays open on the same row, and the new order is saved when you close the launcher.

## Change a command, or add one

`Configure Command` opens the settings window at a command, where it has its alias, its keys and its switch. `Configure Extension`, on a command or a list, opens the page of the plugin that brings it.

You can add [tasks of your own](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), which come first under `cmd+k`.
