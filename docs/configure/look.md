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

## Opening

This opens the launcher on the screen with the mouse, and always empty:

```json
"quickOpen.screen": "mouse",
"quickOpen.preserveInput": 0
```

- `quickOpen.screen`: the screen it opens on: `focusedWindow` (default), `mouse` or `primary`.
- `quickOpen.preserveInput`: for how many seconds your text comes back after you close the launcher without a pick (default `90`).
- `quickOpen.showToggled`: `true` (default) shows On or Off beside a command that switches something, such as `Toggle Dark Mode`.
- `quickOpen.showKeybindings`: `true` (default) shows the key beside a command.
- `quickOpen.showRowKeys`: `true` shows `cmd+1` to `cmd+0` on the first ten rows, in place of their own keys. The keys work also with `false` (default).
- `quickOpen.compact`: `true` shows only the search field until you type, and `down` shows the list. `false` is the default.

## The line below the rows

With the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), a line below the rows says what `return` does, and shows the key for the commands on the row. You can choose which commands it shows, and what it calls them:

```json
"quickOpen.footerCommands": [
    "quickOpen.accept",
    { "command": "files.revealInFinder", "title": "Show" },
    { "command": "quickOpen.showActions", "title": "More" }
]
```

- **An entry** is the id of a command, or an object with `command`, and with `title` and `args` if you want them. The page Keybindings of the settings window shows the id of each command.
- **Its key** comes from [your keys](keys.md). A command without a key shows only its title. A click runs each of them.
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
