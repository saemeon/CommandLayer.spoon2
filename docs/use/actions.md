# Actions

Everything the launcher can do is a command, such as Lock Screen. It is what Hammerspoon calls an action of a Spoon, and the actions of [other Spoons](../extensions/spoons.md#other-spoons) are commands here. The actions of a row are the commands that fit it, such as Reveal in Finder for a file. Without a row, such a command takes what is in front, or asks.

## The actions of a row

`cmd+k` shows what can be done with the highlighted row: a file can be opened with another app, copied or shown in Finder; an app can be quit. "Set Keybinding…" gives a row its own key. With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.23 or newer, the actions open as a small panel beside the row. It has a search field of its own at the bottom, and escape goes back to the list. Otherwise the actions take the place of the list. What fits the kind of row comes first, and what fits any row last.

![The app Notes is found, and command K shows what can be done with it](https://saemeon.github.io/CommandLayer.spoon2/example-apps-1.svg)

## Several rows at once

`tab` selects the row and goes on to the next, and `tab` on it again takes it out. A selected row has a ✓. You can type something else in between: what you selected stays until the launcher closes. Then `cmd+k` or return shows the actions that take all of them, such as Copy, Move to… and Compress for files, Quit for apps, or Close Tab for tabs. Nothing runs before you pick one. A question that takes several answers, such as which apps to quit, works the same way, and return gives it all you selected. For files from different lists and for later, there is the [collection](https://saemeon.github.io/CommandLayer.spoon2/plugin-collection.html).

![Two files are selected with tab, and command K shows what can be done with both](https://saemeon.github.io/CommandLayer.spoon2/example-files-2.svg)

## What is in front of you

`cmd+.` does the same as `cmd+k` for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud, or ask Claude, ChatGPT, Gemini or Perplexity about it.

![The list Context shows the page, the selected text and the window in front, then the actions of the text](https://saemeon.github.io/CommandLayer.spoon2/example-context-1.svg)

## From a text to a command

`shift+cmd+k` starts with the text and finds the command after it. Type `berlin`, press the key, and a small panel opens: `Send “berlin” to…`. Search in it for what gets the text, such as Translate, a quicklink or “Brew: Install”, and press return. A command that needs something else too asks for it. One that cannot use the text, such as a volume of `berlin`, is not listed. Escape goes back to your text.

![Berlin is typed, and shift command K lists the commands that can take it](https://saemeon.github.io/CommandLayer.spoon2/example-quicklinks-2.svg)

## Favorites

"Add to Favorites" keeps an app, a file, a command, a list, a page of System Settings and most other rows at the top of the first list, before you type. "Remove from Favorites" takes it out again. "Move Favorite Up" and "Move Favorite Down" change the order: the list stays open on the same row, and the new order is saved when you close the launcher.

## Change an action, or add one

"Configure Command" opens the settings window at a command, where it has its alias, its keys and its switch. "Configure Plugin", on a command or a list, opens the page of the plugin that brings it.

You can add [tasks of your own](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), which are first among the actions.
