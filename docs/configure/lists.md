# Lists and their order

A list has a name, and can have a prefix. In the settings a list is called a picker: `pickers` in `settings.json` changes a list or adds one:

```json
"pickers": {
    "root": {
        "sections": [
            { "source": "calendar.next", "limit": 1, "title": "Next Event" },
            { "source": "favorites", "limit": 50, "title": "Favorites" },
            { "source": "projects", "limit": 3, "title": "Projects" },
            { "source": "browser.tabs", "limit": 3, "title": "Tabs" }
        ]
    },
    "work": {
        "title": "Work",
        "prefix": "work ",
        "sources": ["projects", "browser.tabs"],
        "order": "given"
    }
}
```

- `root` is the first list. `sections`: what comes first while nothing is typed; the rest follows. Yours replace the shipped ones, which are Next Event and Favorites, so keep those that you want. A source has to be part of the list, and shows 3 rows unless `limit` says more.
- `"without": ["appmenus", "git.init"]` leaves a source, a command or another list out of a list. In the settings window these are switches.
- `"enabled": false` switches a list off.
- `work` is a new list with the rows of two sources. With `"order": "given"` they stay in the order of `sources` while nothing is typed; without it, the rows you used come first.
- Once you type, `order` has no effect. [Search and ranking](search.md) decides.

`projects` has the recent folders of VS Code and the ones zoxide counts. Name the folders where you keep your git repositories, and those are always in it, last:

```json
"projects.folders": ["~/Git", "~/dotfiles"]
```

Sources for this include `apps`, `apps.recent`, `browser.tabs`, `browser.bookmarks`, `commands`, `files.recent`, `projects`, `ssh`, `windows` and `zoxide`. New kinds of rows come from a [plugin](../write/plugin.md). An editor completes the other names, if `settings.json` starts with [`"$schema"`](settings.md#files).

## A prefix of your own

Only the commands (`>`), the help (`?`), `recent ` and `context ` have a prefix at first. Give one to the lists that you open most, in the settings window or here. The names are in the last column of [Lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html):

```json
"pickers": {
    "windows": { "prefix": "w " },
    "files": { "prefix": "f " },
    "tabs": { "prefix": "t " }
}
```

- Type the prefix and the list opens at once. A word needs the space after it, else it takes every text that starts with its letters.
- A prefix takes the texts that start with it out of the first list. With the prefix `color ` for **Colors**, `color pick` no longer finds a command of that name. Short ones get in the way less.
- `"prefix": ""` takes a prefix away, also a shipped one.
- A [link](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html#your-own-links) can have a prefix too. A command cannot get one; give it [a key](keys.md) or an alias.

## Lists of commands

`commands` gives a list a fixed set of commands. With `"presenter": "keyPanel"` they are drawn as tiles, and one key runs a command. This needs the Spoon [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html); without it you get a list with a search field. The tiles do not take the focus from the app in front. In `settings.json`:

```json
"pickers": {
    "sound": {
        "title": "Sound",
        "presenter": "keyPanel",
        "commands": [
            "audio.setOutputDevice",
            { "command": "media.volumeDown", "mnemonic": "j", "after": "stay", "repeat": true },
            { "command": "media.volumeUp", "mnemonic": "k", "after": "stay", "repeat": true }
        ]
    }
}
```

A key for it in `keybindings.json`:

```json
{ "key": "ctrl+alt+s", "command": "quickOpen", "args": { "picker": "sound" }, "global": true }
```

- `mnemonic`: the letter of a tile. If omitted, a free letter is used.
- `"after": "stay"`: the list stays open. Otherwise the command runs when you let the key go.
- `"repeat"`: the command repeats while its key is held.

Two such lists are included: Media: Show Controls, drawn as tiles, and Window: Show Controls, with a search field. `"presenter": "keyPanel"` turns the second into tiles too, and `"presenter": ""` turns the first into a list with a search field:

```json
"pickers": { "windows.controls": { "presenter": "keyPanel" } }
```

## A grid

`"presenter": "grid"` shows a list as a grid, with the search field above it. This is for rows that you find by their picture, and needs the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.24 or newer; without it you get the plain list. **Emoji**, **Icons** and **Screenshots** are grids. The arrow keys move in the grid, so left and right do not move in the text. `""` makes a grid a list again:

```json
"pickers": { "files.downloads": { "presenter": "grid" }, "icons": { "presenter": "" } }
```

![The emoji as a grid, narrowed by the word congrats](https://saemeon.github.io/CommandLayer.spoon2/example-emoji-1.svg)

## Home

The Home list (View: Show Home) leads to other lists. Its rows are yours to set. `sound` is the list made [above](#lists-of-commands):

```json
"pickers": {
    "home": {
        "commands": [
            "system.lockScreen",
            { "picker": "media.controls" },
            { "picker": "sound", "title": "Sound" }
        ]
    }
}
```
