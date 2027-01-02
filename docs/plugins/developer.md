<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/developer.js. -->

# Developer Tools

Helps to find out why something in the launcher does not work: shows its log, the value of every context key and how long each part takes, and sets how much the log holds.

Version 0.1.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/developer.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Developer%20Tools%3A%20)

## Commands

| Command | Id |
| --- | --- |
| Inspect Context Keys | `developer.inspectContextKeys` |
| Reset Performance | `developer.resetPerformance` |
| Set Log Level… | `developer.setLogLevel` |
| Show Logs | `developer.showLogs` |
| Show Performance | `developer.showPerformance` |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- `developer.showLogs` (through `hammerspoon.openConsole`), `developer.setLogLevel` with `{ level }`, `developer.inspectContextKeys` with `{ key }`, `developer.showPerformance` with `{ name }`, `developer.resetPerformance`.
