<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Context

Lists what you can do with what is in front of you: the files selected in Finder, the web page, the selected text, the open document and the window. Press cmd+. in the launcher to open it.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/context.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Context%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read the selected text and the open document.

<!-- Written by hand from here on. -->

## The open document

`cmd+.` also lists the file that is open in the window in front, such as a PDF in Preview. All actions of a file work on it, without a way through Finder: copy its path, show it in Finder, send it, or open it with another app.

"Copy Path", "Copy", "Reveal in Finder", "Quick Look", "Open in Editor", "Open in Terminal" and "Open With…" take it by themselves, also on [a key of their own](../configuration.md#keys). In Finder they take what is selected there. To take another file, find it with `cmd+p` and press `cmd+k`. "Rename…", "Move to…" and "Compress" take the open document only from `cmd+.`.

The app has to tell macOS which file it shows, and not every app does. Nothing is listed for such an app, for a new document that is not saved, for a web page, and for the folder of a terminal.

<!-- Written by hand up to here. -->

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Context | `context ` | What you are working on now: the Finder selection, the web page, the selected text, the open document and the window, with the actions for each. | `context` |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- The `context ` picker (`cmd+.`): the items of `finderSelection`, `activeTab`, `selectedText`, `openDocument` and `focusedWindow`; a pick opens the actions.

<!-- Written by hand up to here. -->
