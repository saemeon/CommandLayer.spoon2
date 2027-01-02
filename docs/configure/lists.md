# Lists

You can give a list a prefix, change what it shows, and make lists of your own. The page Lists of the settings window does most of this. In `settings.json` the setting is `pickers`, since a list is called a picker there. The file can have `"pickers"` only once: if it is there already, add only the lines inside it.

## A prefix of your own

Only the commands (`>`), the help (`?`), Recent (`<`) and `context ` have a prefix by default. Give one to the lists that you open most, in the settings window or here. The names are in the last column of [All lists and prefixes](https://saemeon.github.io/CommandLayer.spoon2/lists.html):

```json
"pickers": {
    "windows": { "prefix": "w " },
    "files": { "prefix": "f " },
    "tabs": { "prefix": "t " }
}
```

- Type the prefix, and the list opens at once. End a word with a space, or it takes every text that starts with its letters.
- A prefix takes the texts that start with it out of the first list. With the prefix `color ` for **Colors**, `color pick` no longer finds a command of that name. So choose one that you do not start a search with.
- `"prefix": ""` takes a prefix away, also a shipped one.
- A [link](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html#your-own-links) can have a prefix too. You cannot give a command one in the settings; give it [a key](keys.md) or an alias.

## What the first list shows before you type

The first list is `root`. Its `sections` say what comes first while nothing is typed; the rest follows:

```json
"pickers": {
    "root": {
        "sections": [
            { "source": "calendar.next", "limit": 1, "title": "Next Event" },
            { "source": "favorites", "limit": 50, "title": "Favorites" },
            { "source": "projects", "limit": 3, "title": "Projects" },
            { "source": "browser.tabs", "limit": 3, "title": "Tabs" }
        ]
    }
}
```

- A source is where rows come from, such as your projects or the tabs of your browser. Here it has to be a part of the list.
- Each section shows 3 rows. `limit` sets another number.
- Your sections replace the shipped ones, which are Next Event and Favorites. Keep those that you want.

## A list of your own

This one has the rows of two sources:

```json
"pickers": {
    "work": {
        "title": "Work",
        "prefix": "work ",
        "sources": ["projects", "browser.tabs"],
        "order": "given"
    }
}
```

With `"order": "given"` the rows stay in the order of `sources` until you type. Without it, those you used come first. Once you type, [search and ranking](search.md) decides.

Sources you can name include `apps`, `apps.recent`, `browser.tabs`, `browser.bookmarks`, `commands`, `files.recent`, `projects`, `ssh`, `windows` and `zoxide`. An editor completes the others, if `settings.json` starts with [`"$schema"`](settings.md#files), and the page of each [extension](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) has its own, at the end. New kinds of rows come from a [plugin](../write/plugin.md).

`projects` has the recent folders of VS Code and those that zoxide counts. Name the folders where you keep your git repositories, and those are in it too:

```json
"projects.folders": ["~/Git", "~/dotfiles"]
```

## Leave something out

```json
"pickers": {
    "root": { "without": ["appmenus", "git.init"] },
    "bluetooth": { "enabled": false }
}
```

- `without` leaves sources, commands or other lists out of a list. In the settings window these are switches.
- `"enabled": false` switches a list off.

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

Two such lists come with the launcher. `Media: Show Controls` (`media.controls`) has tiles, and `Window: Show Controls` (`windows.controls`) has a search field. `"presenter": "keyPanel"` gives a list tiles, and `"presenter": ""` a search field:

```json
"pickers": { "windows.controls": { "presenter": "keyPanel" } }
```

## A grid

`"presenter": "grid"` shows a list as a grid, with the search field above it. This is for rows that you find by their picture, and needs the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) 0.24 or newer; without it you get the plain list. **Emoji**, **Icons** and **Screenshots** are grids. The arrow keys move between the tiles, not in the text you typed. `""` makes a grid a list again:

```json
"pickers": { "files.downloads": { "presenter": "grid" }, "icons": { "presenter": "" } }
```

![The emoji as a grid, narrowed by the word congrats](https://saemeon.github.io/CommandLayer.spoon2/example-emoji-1.svg)

## Home

The list **Home** (`View: Show Home`) leads to other lists. Its rows are yours to set. `sound` is the list made [above](#lists-of-commands):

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
