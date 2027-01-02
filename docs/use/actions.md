# Actions

An action is something you can do with a row, such as Reveal in Finder for a file, or Quit for an app. Highlight the row and press `cmd+k` to see its actions, or the right arrow when you are at the end of your text.

Each action is a command, like everything the launcher can do. So you can also find it by name, or give it a key. It then takes what is in front of you, or asks.

## The actions of a row

`cmd+k` lists the actions that fit this kind of row first, and those that fit any row last. Among the last is "Set Keybinding…", which gives the row a key of its own.

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.23 or newer, the actions open as a small panel beside the row. It has a search field of its own at the bottom, and escape goes back to the list. Without it, the actions take the place of the list.

![The app Notes is found, and command K shows what can be done with it](https://saemeon.github.io/CommandLayer.spoon2/example-apps-1.svg)

## Several rows at once

1. Press `cmd+shift+s`, or pick "Select Several" under `cmd+k`. Each row gets a checkbox.
2. `return` or a click selects a row, and does nothing else. The same again takes it out. You can type something else in between: what you selected stays.
3. `cmd+k` shows the actions that take all of them, such as Copy, Move to… and Compress for files, Quit for apps, or Close Tab for tabs. Nothing runs before you pick one.

Escape, or `cmd+shift+s` again, takes the checkboxes away and forgets what you selected.

A question that takes several answers, such as which apps to quit, has the checkboxes from the start. There `cmd+return` is the answer: all that you selected, or the highlighted row if you selected none.

The checkboxes need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.27 or newer. Without it, a selected row has a ✓, and the list closes and opens again at each one. To gather files from several lists and use them later, there is the [collection](https://saemeon.github.io/CommandLayer.spoon2/plugin-collection.html).

![Two files are selected, and command K shows what can be done with both](https://saemeon.github.io/CommandLayer.spoon2/example-files-2.svg)

## What is in front of you

`cmd+.` does the same as `cmd+k` for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud, or ask Claude, ChatGPT, Gemini or Perplexity about it.

![The list Context shows the page, the selected text and the window in front, then the actions of the text](https://saemeon.github.io/CommandLayer.spoon2/example-context-1.svg)

## From a text to a command

With `cmd+shift+k` you type the text first, and choose the command after it. Type `berlin`, press the key, and a small panel opens: `Send “berlin” to…`. Find in it what should get the text, such as Translate, a quicklink or “Brew: Install”, and press `return`. If the command needs more, it asks. One that cannot use the text, such as a volume of `berlin`, is not listed. Escape goes back to your text.

![Berlin is typed, and shift command K lists the commands that can take it](https://saemeon.github.io/CommandLayer.spoon2/example-quicklinks-2.svg)

## Favorites

Press `cmd+k` on a row and pick "Add to Favorites". Before you type, it is then at the top of the first list. This works for apps, files, commands, lists and most other rows. "Remove from Favorites" takes it out again. "Move Favorite Up" and "Move Favorite Down" change the order: the list stays open on the same row, and the new order is saved when you close the launcher.

## Change an action, or add one

"Configure Command" opens the settings window at a command, where it has its alias, its keys and its switch. "Configure Plugin", on a command or a list, opens the page of the plugin that brings it.

You can add [tasks of your own](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), which are first among the actions.
