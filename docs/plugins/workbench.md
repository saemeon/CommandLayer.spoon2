<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/workbench.js. -->

# Launcher

The base of the launcher: its first list, the lists Commands, Home and Recent, its key, and commands to open your settings files, reload and show mistakes.

Version 0.1.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/workbench.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Launcher%3A%20)

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Clear Search History | Forgets the texts you typed. | `workbench.clearSearchHistory` |
| Open Keyboard Shortcuts (JSON) |  | `workbench.openKeybindings` |
| Open Settings (JSON) |  | `workbench.openSettings` |
| Reload |  | `workbench.reload` |
| Show Home |  | `workbench.showHome` |
| Show Problems | Lists the mistakes in your files. | `workbench.showProblems` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Commands | `>` | Every command of the launcher and its plugins. | `commands` |
| Recent | `recent ` | What you used last: projects, tabs, windows and apps. | `recent` |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- The lists `root`, `commands`, `recent` and `home`, and `workbench.showHome`, `workbench.openSettings`, `workbench.openKeybindings`, `workbench.reload`, `workbench.showProblems`, `workbench.clearSearchHistory`.
