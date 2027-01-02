<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/shell.js. -->

# Shell Commands

Puts your own command lines into the launcher. Each one that you name in the settings is a row that runs, or a list of the lines it prints. They run in the background, without a terminal window.

Version 0.2.0 · changed 2027-01-02

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/shell.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Shell%20Commands%3A%20)

```json
"shell.commands": [
    { "title": "Flush DNS", "cmd": "dscacheutil -flushcache" },
    { "title": "Count Words", "cmd": "echo ${selectedText} | wc -w" },
    { "title": "Disk Usage", "cmd": "du -sh ~/${pick:Desktop,Documents,Downloads}/*", "output": "window" },
    { "title": "Look Up a Host", "cmd": "dig +short ${input:Which host}", "output": "window" }
]
```

- A [placeholder](../configuration.md#placeholders) is written as one quoted word, so that no text can run as a command. Do not put quotes around it: inside quotes, backticks, a comment, `$((…))` or a here-document the command does not run, and the launcher says so.
- `output`: `"alert"` shows the last line for a moment, `"window"` all of it.

A command with more than one question asks them together, in a small window. Return runs it, escape leaves it. `"form.enabled": false` asks one after the other in the launcher.

## Lists from a command line

Each line that the command prints is a row.

```json
"shell.lists": [
    { "title": "Papers", "cmd": "ls -d ~/Papers/*.pdf", "prefix": "papers " },
    { "title": "Branches", "cmd": "git branch --format='%(refname:short)'", "cwd": "~/Code/site",
      "command": "shell.run", "args": { "cmd": "git -C ~/Code/site switch ${line}" } }
]
```

- Pick Papers in the launcher and its rows appear, or type `papers ` and a part of a name.
- A row that is a file or a folder has the actions of one with `cmd+k`. Return opens a file, a folder or a web address, and copies any other text.
- `command` and `args` run something else with the row. `${line}` is the row's line. In a `cmd` it is one quoted word. `args` can also ask, with `${input:Name}`; the `cmd` of the list cannot, as it also runs while you type.
- A key opens a list with `"command": "shell.pickFromList", "args": { "list": "Papers" }`.
- A list has 1000 rows at most.

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `shell.commands` |  | Your own commands. `${key}` in cmd is a context key, such as `${selectedText}` or `${clipboard}`, and is one quoted word, so put no quotes around it; `${date}` is today; `${input:Which branch}` asks you for a text and `${pick:one,two}` for a choice. |
| `shell.lists` |  | Lists of your own, each from a command line such as ls -d ~/Papers/\*.pdf. |

## Changelog

- 0.2.0 (2027-01-02): The `args` of a list can ask a question. One in its `cmd` is a problem that is shown.

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shortcuts](shortcuts.md) · [Tasks](tasks.md) · [URL Handler](urlhandler.md)

## For keys and plugins of your own

- Kinds of rows: `shellCommand`, `shellList`, `shellLine` (with `text`).
- `shell.pickFromList` with `{ list, line }`, a list of `shell.lists` by its title; `shell.run` with `{ cmd, title, cwd, output, values }`: a list runs as it is, a text through `zsh -lc`; `output: "window"` shows all of it.
