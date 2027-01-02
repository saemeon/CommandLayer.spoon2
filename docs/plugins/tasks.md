<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/tasks.js. -->

# Tasks

Adds commands of your own, written in tasks.json in VS Code's form, also for a file, a folder, a text or a link. The right-click menu of other apps can offer them through a Quick Action. Also runs the tasks of a project, and asks before it runs a file that is new or has changed.

Version 0.2.0 · changed 2027-01-02

[Your Own Entries](../plugins/README.md#your-own-entries), [Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/tasks.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Tasks%3A%20)

A task is a command that you write yourself, in `tasks.json`. The file has the form of [VS Code's](https://code.visualstudio.com/docs/debugtest/tasks), so a task from there works here.

```jsonc
{
  "version": "2.0.0",
  "tasks": [
    { "label": "Count Lines", "type": "shell", "command": "wc -l ${file}", "presentation": { "reveal": "never" } },
    { "label": "Open Ticket", "type": "open", "command": "https://example.com/browse/${0}", "match": "[A-Z]+-[0-9]+" },
    { "label": "Save in the Web Archive", "type": "open", "command": "https://web.archive.org/save/${url}" },
    { "label": "Build Site", "type": "shell", "command": "make html", "options": { "cwd": "~/Code/site" } },
    { "label": "Show Site", "type": "open", "command": "http://localhost:8000", "dependsOn": "Build Site" }
  ]
}
```

**Each task is a command.** "Count Lines" has the id `tasks.countLines`, so it can have a key and an alias. A new label is a new id.

**A variable says what a task is for.** It is then offered with `cmd+k` on such a row, and with `cmd+.` for what is in front. Started from the first list or a key, it takes what is in front, or asks.

| In the task | It is for |
|---|---|
| `${file}`, `${fileBasename}`, `${fileDirname}`, `${relativeFile}` and the others of a file | a file |
| `${workspaceFolder}`, `${workspaceFolderBasename}` | a project or a folder |
| `${selectedText}` | a text |
| `${url}` | a link |

- With `match`, a task is only for what fits the regular expression. `${0}` is what was found, `${1}` its first group. Without one of the variables above it is about a text.
- `when` is a further [condition](../configuration.md#keys).
- `${clipboard}`, `${date}` and the other [placeholders](../configuration.md#placeholders) work too, and so do `${env:NAME}` and `${userHome}`. Questions are `inputs`, as in VS Code.

**The types**

| `type` | What `command` is |
|---|---|
| `shell` | A command line. `args` are quoted as in VS Code |
| `process` | A program, with `args` |
| `npm` | Nothing: `script` names a script of `package.json`. In your own file it needs `options.cwd`. The lock file says whether npm, pnpm, yarn or bun runs it |
| `open` | An address or a file |
| `commandLayer` | The id of a command of the launcher. `args` is an object |

`open` and `commandLayer` are ours and work in your own file only.

**Where it runs.** A task runs in a terminal window. With `"presentation": { "reveal": "never" }` it runs in the background, and its last line is shown for a moment. With `"silent"` a window shows all it said when it fails. `"close": true` closes the terminal at the end, and `"panel": "new"` takes a new one.

**Several in order.** `dependsOn` runs other tasks first: all together, or one after the other with `"dependsOrder": "sequence"`. One that fails stops the rest.

**What cannot work.** VS Code's `${lineNumber}`, `${config:…}` and `${command:…}`, the task types of its extensions, and an input that is a password. Such a task is left out. `problemMatcher`, `runOptions` and the rest of `presentation` have no effect. "Show Problems" names each of them.

"Add to the Right-Click Menu" adds an entry to the menus of other apps, which opens the list Context, with your tasks first.

## In the settings window and in an editor

The settings window shows your tasks on the page of this plugin, where you can change one or add one. What is rare has no field there, and stays in the file as it is. In an editor, `"$schema": "./tasks.schema.json"` turns on completion.

## Tasks of a project

"Run Project Task…", in the actions of a project, lists the tasks in its `.vscode/tasks.json`. The first time, it asks whether you trust the file, and again when the file has changed.

- "Run Project Task on File…" is offered on a file, when its project has tasks. It lists those with `${file}` or another variable of a file.
- "Run Build Task…" and "Run Test Task…" run the default task of that `group`.
- A task that cannot run here is grey and says why.

## Commands

| Command | Id |
| --- | --- |
| Add to the Right-Click Menu | `tasks.addToRightClickMenu` |
| Open User Tasks | `tasks.openUserTasks` |
| Run Build Task… | `tasks.runBuildTask` |
| Run My Task… | `tasks.runTask` |
| Run Project Task on File… | `tasks.runProjectTaskOnFile` |
| Run Project Task… | `tasks.runProjectTask` |
| Run Test Task… | `tasks.runTestTask` |

## Changelog

- 0.2.0 (2027-01-02): Each own task is a command, for the file, folder, text or link that it names. Questions, `dependsOn`, `npm` and VS Code's quoting work. `options.env` is no longer ignored. The setting `actions.own` and the plugin Your Actions have ended; their entries are tasks now.

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [URL Handler](urlhandler.md)

## For keys and plugins of your own

- Kinds of rows: `task`.
- Context keys: `hasProjectTasks`.
- `tasks.<name>`, one for each own task, with `file`, `folder`, `text` or `link` for what it is about; `tasks.runTask` with `{ task }` (an item or its label), `tasks.runProjectTask` with `{ project, task }`, `tasks.runProjectTaskOnFile` with `{ file, task }`, `tasks.runBuildTask` and `tasks.runTestTask` with `{ project }`, `tasks.openUserTasks`, `tasks.addToRightClickMenu`.
- A value from an item or the screen is always a text for the shell. The answer to an input goes in as it was typed, as in VS Code.
