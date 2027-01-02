<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/settingswindow.js. -->

# Settings Window

A window with every setting, list and key. It writes your changes to your files, such as settings.json. Its page About leads to the Changelog, to GitHub and to the Documentation.

Version 0.3.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/settingswindow.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Settings%20Window%3A%20)

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Configure Command |  | `settingswindow.configureCommand` |
| Configure Plugin |  | `settingswindow.configurePlugin` |
| Open Settings |  | `settingswindow.open` |
| Set Keybinding… | Opens the settings window at the keys of the row. | `settingswindow.setKeybinding` |

## Changelog

- 0.3.0 (2027-01-02): Shows and changes what a plugin keeps in a file of its own, such as your tasks and snippets.
- 0.2.0 (2027-01-02): Shows what to do first and the changelog on the page of a plugin.

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- Context keys: `canHaveKeybinding`, `canConfigureCommand`, `canConfigurePlugin`.
- `settingswindow.open`, `settingswindow.setKeybinding`, `settingswindow.configureCommand` and `settingswindow.configurePlugin` with `{ row }`, `settingswindow.set` with `{ key, value }` for a plugin with a switch of its own, which gives `true` once it is written; it alone writes the person's files, through `lib/jsoncedit.js`.
