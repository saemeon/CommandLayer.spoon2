# Your own entries

Each of these plugins has entries of your own, in a setting or a file:

| You want | Plugin |
|---|---|
| A link, or a search of a website | [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html) |
| A text to paste | [Snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) |
| A command line, or a list made from what it prints | [Shell Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html) |
| A script | [AppleScript](https://saemeon.github.io/CommandLayer.spoon2/plugin-applescript.html), [Shortcuts](https://saemeon.github.io/CommandLayer.spoon2/plugin-shortcuts.html), [Raycast](https://saemeon.github.io/CommandLayer.spoon2/plugin-raycast.html) |
| A command for a text, a file, a folder or a link, in VS Code's format | [Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) |
| A command for one web page | [Site Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-sites.html) |
| An email that you send often | [Share](https://saemeon.github.io/CommandLayer.spoon2/plugin-share.html#emails-you-send-often) |
| A file to start from | [Files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#new-files-and-folders) |
| A question for an AI, or a way to rewrite a text | [AI](https://saemeon.github.io/CommandLayer.spoon2/plugin-ai.html), [Rewrite](https://saemeon.github.io/CommandLayer.spoon2/plugin-rewrite.html) |

![The text papers bees is typed, and the lines that a shell command prints are rows](https://saemeon.github.io/CommandLayer.spoon2/example-shell-1.svg)

## Placeholders

They work in links, [templates for new files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#settings-for-new-files), shell commands, [lists from a command line](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html#lists-from-a-command-line) and AppleScripts. [Your own tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) and [snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) have those of VS Code. In a shell command and in an AppleScript a value comes with its own quotes, so do not put quotes around a placeholder there.

Without a value, such as `${selectedText}` with nothing selected, nothing is opened, pasted or made. Only a shell command runs all the same, with an empty text in that place.

| Placeholder | What it becomes |
|---|---|
| `${query}` | The text you type. Only in links and in [`spoons.methods`](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html) |
| `${selectedText}` | The selected text |
| `${clipboard}` | The text you copied. A copy from a password manager is left out |
| `${url}`, `${pageTitle}` | The page in front, in a browser |
| `${date}` | Today, as `2027-01-31` |
| `${date:D MMMM YYYY}` | Today in another form |
| `${date+7d}`, `${date-1M:MMMM}` | Another day: here in a week, and the month before |
| `${input:Which host}` | A text that you are asked for. In a list only in `args`; in tasks see [inputs](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) |
| `${pick:one,two}` | A choice that you are asked for. In a list only in `args`, and not in tasks |

Every other context key works as well. "Inspect Context Keys" lists them all with their value now.

**The form of a date**

| Letters | Meaning |
|---|---|
| `YYYY`, `YY` | Year |
| `MMMM`, `MMM`, `MM`, `M` | Month: name, short name, two digits, number |
| `DD`, `D` | Day |
| `dddd`, `ddd` | Day of the week: name, short name |
| `HH`, `H`, `hh`, `h`, `A` | Hour to 23, hour to 12, AM or PM |
| `mm`, `ss` | Minutes, seconds |
| `[at]` | A text that stays as it is |

Steps are in `y`, `M`, `w`, `d`, `h` and `m`: years, months, weeks, days, hours and minutes. Several work too: `${date+1M-1d}`.

**Modifiers** change a value. They have the names of VS Code's snippets, and `trim` is added:

- `${selectedText:/upcase}`, `/downcase`, and `/capitalize` for the first letter.
- `${clipboard:/trim}` without the space around it.
- Several, one after the other: `${clipboard:/trim:/downcase}`.

## What a command requires

Conditions that have to be true before a command runs. Every command has the setting `<command>.requires` for them. It takes the place of what the plugin says, and `[]` requires nothing. The program that a whole plugin needs stays required. This is still an experiment, so the settings may change.

```json
"plex.watch.requires": ["tailscaleOn", "filmServerOn", "wiimSource == 'HDMI'"],
"contextKeys": {
    "filmServerOn": {
        "title": "Film Server",
        "check": "curl -sf -m 4 http://films.example:32400/identity",
        "hint": "start Plex on the server"
    }
}
```

A condition is a [when clause](keys.md) over context keys. `when` only offers a command while the condition is true; `requires` makes it true first. The conditions are met one after the other, however the command is run. `"a && b"` is the same as two conditions.

- `tailscaleOn` and `wiimSource == 'HDMI'` can be changed: the context key names the command for it. `plex.watch` and `wiimSource` come with the [Spoons MediaStack and WiiM](../extensions/spoons.md#other-spoons). The launcher runs that command, looks every second whether the condition is true, and gives up after 30 seconds. That command can require something itself: with `"wiim.source.requires": ["tailscaleOn"]`, everything that needs the source gets Tailscale too.
- A key such as `ripgrepInstalled` says whether a program is there. It is only checked. Without the program, the command says what it needs and comes last. In a list whose commands you named, it keeps its place.
- Any other condition, such as `!tailscaleOn`, is only checked.
- A context key that gives no value counts as not true, also with `!`.

`contextKeys` adds context keys of your own, which work in `when` clauses too. A global key cannot wait for a check, so its `when` cannot use them. `check` is a command line that succeeds while the key is true; it has five seconds. With `command` and `args` the launcher can make it true. For a command line that is `shell.run`:

```json
"contextKeys": {
    "dockerOn": { "title": "Docker", "check": "docker info", "command": "shell.run", "args": { "cmd": "open -a OrbStack" } }
}
```
