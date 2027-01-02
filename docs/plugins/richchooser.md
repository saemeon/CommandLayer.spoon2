<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# RichChooser

Draws the list with headings, the letters that match, and the colours of a theme. Needs the Spoon RichChooser; without it the list is plain. Here you also choose the sizes and what a row shows.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/richchooser.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=RichChooser%3A%20)

## Before you start

- Load the Spoon [RichChooser](../spoons/RichChooser.md) first.

<!-- Written by hand from here on. -->

Once the Spoon is loaded, the launcher uses it. How it looks is on the page Appearance of the settings window, or in `settings.json`:

```json
"richchooser.layout": "large",
"richchooser.theme": "Graphite"
```

- `richchooser.layout` has the sizes and what a row shows: `large`, `standard`, `compact`, `spacious`, `plain`, or [one of your own](https://saemeon.github.io/Spoons2/RichChooser.html).
- `richchooser.theme` has the colours: `Amber`, `Violet`, `Graphite`, or a theme for VS Code. The settings window offers those that VS Code and its extensions have on your Mac. Each theme goes with each layout.
- `richchooser.lightTheme` is another one for when macOS is in light mode. `Amber`, `Violet` and `Graphite` are light and dark, so they need none; most themes for VS Code are one of the two.
- `richchooser.width` and `richchooser.textSize` are in points. Without them they are those of the layout.
- The settings window shows a picture of the list on the pages Appearance and RichChooser, in light or dark mode. It follows each change.
- On a slow Mac: `plain` draws in about a third of the time of the other layouts, and `"quickOpen.showKeybindings": false` saves up to a third in those. Themes and headings cost next to nothing.
- `"quickOpen.presenter": "chooser"` goes back to the launcher's own simple list. While the Spoon is not loaded, or is older than version 0.22, the launcher draws the list itself.

<!-- Written by hand up to here. -->

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `richchooser.layout` | `"large"` | The sizes, and what a row shows. All but plain take about equally long to draw. You can add your own in your init.js. |
| `richchooser.lightTheme` |  | Another theme for when macOS is in light mode. You need it only for a theme that is not light and dark. |
| `richchooser.textSize` |  | The size of the name in each row, in points. By default it is that of the layout. |
| `richchooser.theme` | `"Amber"` | The colours. The first ones are RichChooser's own, the others are the themes that VS Code and its extensions have on this Mac. All are equally fast. The tiles of the media controls and the display of Voice have the same. |
| `richchooser.width` |  | The width of the launcher, in points. By default it is that of the layout. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- The presenters `chooser`; `richChooser` and `grid`; `keyPanel`. Each of the last two plugins needs its Spoon.

<!-- Written by hand up to here. -->
