<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Menu Bar

Puts the launcher in the menu bar, with a menu of commands you choose. Its icon changes when one of your files has a mistake.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/menubar.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Menu%20Bar%3A%20)

<!-- Written by hand from here on. -->

An item in the menu bar opens the launcher, its settings and your files, shows problems and reloads. Its sign changes when one of your files has a mistake. `"menubar.enabled": false` removes it; `menubar.commands` sets its entries: a command's id, `{ "command", "title", "args" }`, or `"-"` for a line.

<!-- Written by hand up to here. -->

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `menubar.commands` | a list | The entries of the menu, from top to bottom. In the file, each is a command's id, { command, title, args }, or "-" for a line. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- The item in the menu bar; the setting `menubar.commands` names its commands.

<!-- Written by hand up to here. -->
