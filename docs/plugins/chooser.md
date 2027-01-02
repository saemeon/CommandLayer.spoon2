<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/chooser.js. -->

# Hammerspoon Chooser

The plain list with a search field. The launcher uses it when you choose it, and while the Spoon RichChooser is not loaded.

Version 0.1.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/chooser.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Hammerspoon%20Chooser%3A%20)

Without the Spoon RichChooser, this plugin draws the list. It has settings of its own:

```json
"chooser.width": 0.5,
"chooser.visibleRows": 12,
"chooser.textSize": 15
```

- `chooser.width` is a share of the screen (0.4). The others are `chooser.subTextSize`, `chooser.querySize`, `chooser.queryColor` and `chooser.placeholderColor`.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `chooser.placeholderColor` |  | The hint in the empty search field. By default it is grey. |
| `chooser.queryColor` |  | The text you type. By default it is black or white, after light and dark mode. |
| `chooser.querySize` | `20` | The size of the text you type, in points. |
| `chooser.subTextSize` | `12` | The size of the smaller text below the name, in points. |
| `chooser.textSize` | `14` | The size of the name in each row, in points. |
| `chooser.visibleRows` | `10` | How many rows the launcher shows before it scrolls. |
| `chooser.width` | `0.4` | The width of the launcher, as a share of the screen's width. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- The presenters `chooser`; `richChooser` and `grid`; `keyPanel`. Each of the last two plugins needs its Spoon.
