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

If a placeholder has no value, such as `${selectedText}` with nothing selected, nothing is opened, pasted or made. Only a shell command still runs, with an empty text in that place.

| Placeholder | What it becomes |
|---|---|
| `${query}` | The text you type. Only in links and in [`spoons.methods`](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html) |
| `${selectedText}` | The selected text |
| `${clipboard}` | The text you copied. A copy from a password manager is left out |
| `${url}`, `${pageTitle}` | The page in front, in a browser |
| `${date}` | Today, as `2027-01-31` |
| `${date:D MMMM YYYY}` | Today in another form |
| `${date+7d}`, `${date-1M:MMMM}` | Another day: here in a week, and the month before |
| `${input:Which host}` | A text that you are asked for. In a [list from a command line](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html#lists-from-a-command-line) it works only in `args`. Tasks have [inputs](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) for this |
| `${pick:one,two}` | A choice that you are asked for. In a list from a command line it works only in `args`, and in tasks not at all |

A placeholder is a context key: a fact that the launcher knows. Every other one works too. "Inspect Context Keys" lists them all with their value now.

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
- `${clipboard:/trim}` without spaces at its start and end.
- Several, one after the other: `${clipboard:/trim:/downcase}`.

## What a command requires

Some commands only work when something else is ready, such as a VPN that is on. You can tell the launcher what a command needs. Before it runs the command, it checks this and switches on what it can. This is an experiment, so the settings may change.

With this, "SSH: Connect" switches the VPN Tailscale on first:

```json
"ssh.connect.requires": ["tailscaleOn"]
```

`tailscaleOn` is a context key that comes with a plugin. You can add your own. This one says whether Docker runs, and how to start it:

```json
"contextKeys": {
    "dockerOn": { "title": "Docker", "check": "docker info", "command": "shell.run", "args": { "cmd": "open -a OrbStack" } }
}
```

- Every command has the setting `<command>.requires`, a list of conditions. It replaces what the plugin says, and `[]` requires nothing. The program that a whole plugin needs stays required.
- `contextKeys` adds context keys of your own: facts that you can also use in `when`. `check` is a command line that succeeds while the fact is true, within five seconds. `command` and `args` are what makes it true. Without them, the launcher can only check it, and a `hint` tells you what to do.
- A global key cannot wait for a check, so its `when` cannot use them.

A condition is [written like `when`](keys.md#a-key-for-one-list-or-in-one-app). The difference: `when` only offers a command while the condition is true, and `requires` makes it true first. Several are met one after the other.

This one starts a film on a server at home. It needs the VPN, the server and the right input of the speaker:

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

- The launcher can change `tailscaleOn` and `wiimSource == 'HDMI'`, since these context keys name a command for it. It runs that command and looks every second whether the condition is true. After 30 seconds it gives up.
- That command can require something itself. With `"wiim.source.requires": ["tailscaleOn"]`, everything that needs the speaker's input switches Tailscale on too.
- `filmServerOn` has no command, so it is only checked. The same is true of any other condition, such as `!tailscaleOn`.
- A key such as `ripgrepInstalled` says whether a program is there. Without the program, the command says what it needs and comes last in the list. In a list whose commands you named, it keeps its place.
- A context key that gives no value counts as not true, also with `!`.

`plex.watch` and `wiimSource` come with the [Spoons MediaStack and WiiM](../extensions/spoons.md#other-spoons).
