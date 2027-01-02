<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Favorites

Keeps the rows you choose at the top of the first list. Press cmd+k on a row, such as an app, a file, a command, a list or a settings pane, and pick Add to Favorites. Move Favorite Up and Move Favorite Down change their order.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/favorites.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Favorites%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Add to Favorites | `favorites.add` |
| Move Favorite Down | `favorites.moveDown` |
| Move Favorite Up | `favorites.moveUp` |
| Remove from Favorites | `favorites.remove` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `favorites.commands` |  | Your favorites, from top to bottom. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `isFavorite`, `canBeFavorite`.
- `favorites.add`, `favorites.remove`, `favorites.moveUp` and `favorites.moveDown` with `{ row }`, through `settingswindow.set`. A write loads the settings again and closes the launcher, so a move is written once the launcher has closed, or when the plugin is unloaded; what a row runs is worked out in `lib/whatruns.js`. A row can be a favorite, and have a keybinding, when it has a `path` or names its item in `args`, as `args: { pane: { kind, id, url, label } }`; a row that is gone tomorrow, such as a window, does neither.

<!-- Written by hand up to here. -->
