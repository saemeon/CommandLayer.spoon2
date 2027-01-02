# Look

You can change the theme, the size of the rows, the icons, the colours and where the launcher opens. The page Appearance of the settings window has all of this too.

## Theme and icons

This chooses small rows, a grey theme and the icons of VS Code:

```json
"richchooser.layout": "compact",
"richchooser.theme": "Graphite",
"quickOpen.iconTheme": "codicons"
```

- `richchooser.theme`: `Amber` (default), `Violet`, `Graphite`, or a theme of VS Code that is on your Mac.
- `richchooser.layout`: `large` (default), `standard`, `compact`, `spacious` or `plain`.
- `quickOpen.iconTheme`: Apple's symbols if it is empty (default), or `codicons`, which needs [its font](https://saemeon.github.io/CommandLayer.spoon2/plugin-codicons.html).

The theme and the layout need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). Without it you get [the plain list](https://saemeon.github.io/CommandLayer.spoon2/plugin-chooser.html).

### The themes

These three have light and dark colours, and follow macOS. Most themes of VS Code, such as `Dark Modern`, are only light or only dark. The page Appearance of the settings window shows a picture of each layout and of every theme on your Mac, and a click chooses it. For a theme that is only light or only dark, `richchooser.lightTheme` is the theme in light mode.

| Theme | Light | Dark |
|---|---|---|
| Amber | ![The theme Amber in light mode](https://saemeon.github.io/CommandLayer.spoon2/look-amber-light.svg) | ![The theme Amber in dark mode](https://saemeon.github.io/CommandLayer.spoon2/look-amber-dark.svg) |
| Violet | ![The theme Violet in light mode](https://saemeon.github.io/CommandLayer.spoon2/look-violet-light.svg) | ![The theme Violet in dark mode](https://saemeon.github.io/CommandLayer.spoon2/look-violet-dark.svg) |
| Graphite | ![The theme Graphite in light mode](https://saemeon.github.io/CommandLayer.spoon2/look-graphite-light.svg) | ![The theme Graphite in dark mode](https://saemeon.github.io/CommandLayer.spoon2/look-graphite-dark.svg) |

### The layouts

Each layout goes with each theme.

**`large`**: default, high rows with the description on a second line.

![The layout large](https://saemeon.github.io/CommandLayer.spoon2/look-large.svg)

**`standard`**: lower rows, with the description beside the title.

![The layout standard](https://saemeon.github.io/CommandLayer.spoon2/look-standard.svg)

**`compact`**: the smallest rows, without icons, and a frame around the search field. The name of a group is at the right.

![The layout compact](https://saemeon.github.io/CommandLayer.spoon2/look-compact.svg)

**`spacious`**: a large search field and large titles, without headings.

![The layout spacious](https://saemeon.github.io/CommandLayer.spoon2/look-spacious.svg)

**`plain`**: only the titles. It is the fastest to draw.

![The layout plain](https://saemeon.github.io/CommandLayer.spoon2/look-plain.svg)

## Opening

This opens the launcher on the screen with the mouse, and always empty:

```json
"quickOpen.screen": "mouse",
"quickOpen.preserveInput": 0
```

- `quickOpen.screen`: the screen it opens on: `focusedWindow` (default), `mouse` or `primary`.
- `quickOpen.preserveInput`: for how many seconds your text comes back after you close the launcher without a pick (default `90`).
- `quickOpen.showToggled`: `true` (default) shows On or Off beside a command that switches something, such as `Toggle Dark Mode`.
- `quickOpen.showKeybindings`: `true` (default) shows the key beside a command. With more than one key you see the newest, and one of `f13` to `f20` only if there is no other.
- `quickOpen.showRowKeys`: `true` (default) shows `cmd+1` to `cmd+0` on the first ten rows, in place of their own keys. The keys work also with `false`.
- `quickOpen.compact`: `true` shows only the search field until you type, and `down` shows the list. `false` is the default. It has nothing to do with the layout `compact`, which makes the rows small.

## The line below the rows

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), a line below the rows says what `return` and `cmd+return` do, and shows the key for the commands on the row. You can choose which commands it shows, and what it calls them:

```json
"quickOpen.footerCommands": [
    "quickOpen.accept",
    { "command": "files.revealInFinder", "title": "Show" },
    { "command": "quickOpen.showActions", "title": "More" }
]
```

- **An entry** is the id of a command, or an object with `command`, and with `title` and `args` if you want them. The page Keybindings of the settings window shows the id of each command.
- **Its key** comes from [your keys](keys.md). A command without a key, or whose key does nothing now, shows only its title. A click runs each of them.
- **A command that cannot be used** on the highlighted row is left out, such as `files.revealInFinder` on an app.
- **Without a title**, `quickOpen.accept` says what `return` does with the row, such as Open or Run.

If the list is empty (default), the line stays as it is. A question, and the checkboxes of `Select Several`, always have their own line. `"richchooser.footer": false` leaves the line out. As with each setting, every [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) can have its own.

## Your own colours

`quickOpen.style` replaces parts of the theme, in lists, in tiles and in the display of Voice. All fields are optional.

```json
"quickOpen.style": { "borderColor": "#FF9500", "borderWidth": 1.5, "cornerRadius": 18, "selectionColor": "#0A84FF73" }
```

- Colours, as `#RRGGBB` or with transparency `#RRGGBBAA`: `backgroundColor` (without it, the plain list has a glass background), `borderColor`, `textColor`, `subTextColor`, `selectionColor`.
- Sizes in points: `borderWidth`, `cornerRadius`.

The width, the number of rows and the size of the text belong to what draws the list. They are settings of [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html#settings) or of [the plain list](https://saemeon.github.io/CommandLayer.spoon2/plugin-chooser.html#settings).

## Preview

This is experimental and off by default:

```json
"quickOpen.preview": true
```

A pane to the right of the list then shows what is in the highlighted row:

- the start of a text file, a picture, or the first page of a PDF
- the names in a folder
- the lines around a line found with `Search In…`

If there is no room beside the list, the launcher does not show it. It does not download a file that is only in the cloud.
