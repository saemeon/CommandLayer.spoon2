<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Ranking

Orders the rows by how well they match and by what you used. Press cmd+k on a row and pick Reset Ranking to forget its use.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/ranking.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Ranking%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Reset Ranking | Forgets the use of one row. | `ranking.reset` |
| Reset Ranking of Everything | Forgets the use of every row. | `ranking.resetAll` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `ranking.history` | `50` | How many of the rows you used come first, where your use decides. |
| `ranking.learn` | `true` | Puts first what you picked for the same text before. |
| `ranking.sections` | `true` | Says where the rows you used begin, and where the others do. While you type it does so if use decides first. |
| `ranking.unused` | `"given"` | The order of the rows you did not use. |
| `ranking.usage` | `"recency"` | Which of the rows you used come first. |
| `ranking.whenTyped` | `"bonus"` | What your use does once you type. With nothing typed it always decides. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- The ranker, and `ranking.reset` for one row and `ranking.resetAll`.

<!-- Written by hand up to here. -->
