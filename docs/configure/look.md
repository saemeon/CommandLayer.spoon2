# Look

The Spoon RichChooser draws the list with headings and a theme: see [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). Without it you get [the plain list](https://saemeon.github.io/CommandLayer.spoon2/plugin-chooser.html). [Key Panel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) draws tiles.

## Opening

```json
"quickOpen.screen": "mouse",
"quickOpen.preserveInput": 90
```

- `quickOpen.screen`: the screen the launcher opens on: `focusedWindow` (the default), `mouse` or `primary`.
- `quickOpen.preserveInput`: for how many seconds your text comes back after you close the launcher without a pick. `0` always opens the launcher empty.
- `quickOpen.showToggled`: On or Off beside a command that switches something, such as Toggle Dark Mode. `false` leaves it out.
- `quickOpen.showKeybindings`: `false` leaves out the key beside a command. RichChooser draws it as keys at the right.
- `quickOpen.showRowKeys`: `true` shows `cmd+1` to `cmd+9` on the first nine rows, as in Alfred. The keys work without it.
- `quickOpen.compact`: `true` shows only the search field until you type. Arrow down shows the list.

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

A pane to the right of the list then shows what is in the highlighted row: the start of a text file, a picture, the first page of a PDF, the names in a folder, or the lines around a line found with `Search In…`. If there is no room beside the list, it is not shown. A file that is only in the cloud is not downloaded for it.
