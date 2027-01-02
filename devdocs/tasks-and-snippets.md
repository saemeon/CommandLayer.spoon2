# Tasks and snippets, as in VS Code

A proposal. Nothing of it is built.

**The rule:** both files mean what they mean in VS Code. A file from VS Code works here unchanged. This page lists only where we add something, and what cannot work.
A field that cannot work is never ignored silently: you read which one and why.

## Tasks

`tasks.json` beside `settings.json` holds your own tasks. `.vscode/tasks.json` holds those of a project, and runs only after you said that you trust it.

**As in VS Code:** `shell`, `process` and `npm`; `args` with `strong`, `weak` and `escape`, and the same quoting without them; `cwd`, `env` and `shell`; `dependsOn` in parallel or in sequence;
`inputs`; `osx`; `detail`, `hide` and `icon`; `group`, with Run Build Task and Run Test Task; a closed, new or hidden terminal (`close`, `panel: "new"`, `reveal`).

**What we add**, in your own file only, as a project's file can come from someone else:
- The type `commandLayer` runs a command of the launcher.
- `${selectedText}`, `${clipboard}` and the other context keys. Their text is always quoted, so that it cannot run as a command.

**What cannot work**

| | Why | What happens |
|---|---|---|
| `${file}`, `${lineNumber}`, `${config:…}`, `${command:…}`; `${workspaceFolder}` in your own file | only an editor or a project knows them | the task is grey |
| types of extensions, such as `typescript` | the extension makes the command | the task is grey |
| waiting for a task that never ends (`isBackground`) | VS Code reads its output for a sign | the task is grey; alone it runs |
| `password: true` in an input | the answer would be seen in the terminal | the task is grey |
| `problemMatcher`, `runOptions`, the rest of `presentation` | there is no Problems list and no panel | the task runs, and the field is named |

**Order.** One that fails stops the rest, as in VS Code. VS Code owns its terminal and is told when a program ends. Terminal and WezTerm do not tell us. So:
- Terminal tasks that follow each other run in one window, one after the other.
- When a launcher command comes next, the terminal writes its exit code into a small temporary file, and the launcher waits for that.

```jsonc
{
  "version": "2.0.0",
  "tasks": [
    { "label": "Build site", "type": "shell", "command": "make html",
      "options": { "cwd": "~/Code/site", "env": { "MODE": "production" } } },
    { "label": "Publish site", "type": "commandLayer", "command": "media.playPause", "dependsOn": "Build site" }
  ]
}
```

**No terminal of our own.** It would be a terminal app: drawing, colours, keys, scrolling, copying. Terminal and WezTerm do that, and the small file gives us the one thing that is missing.

## Snippets

Files in `snippets/` beside `settings.json`, with the names and the form of VS Code's: `*.code-snippets`, and `<language>.json`.
With `"snippets.includeVSCode": true` (off at first) the snippets from VS Code's own folder are there too. They are only read.
The files take the place of the setting `snippets.snippets`, so there is one form.

| Command | What it does |
|---|---|
| Snippets: Insert Snippet… | pastes it into the app in front |
| Snippets: Copy Snippet… | copies it |
| Snippets: Expand Prefix | for a key: type `reply`, press the key, and the snippet stands in its place. It selects the word before the cursor, or takes what you selected. Not in a terminal, where nothing can be selected from outside |
| Snippets: Configure Snippets | opens the files |

Nothing watches what you type. Who wants that loads the Spoon Snippets, as now.

**As in VS Code:** `prefix`, `body`, `description`; `$1`, `${1:name}`, choices, `$0`; variables with defaults; changes such as `${1:/upcase}` and `${TM_SELECTED_TEXT/a/b/}`.

**What we add:** every context key is a variable, such as `${pageTitle}`.

**What differs**

| | Why | What happens |
|---|---|---|
| tab from gap to gap | the launcher cannot follow the cursor in another app | it asks for all gaps first, in one window, then pastes |
| `TM_LINE_NUMBER`, `WORKSPACE_NAME` and others of an editor | there is no editor | its default, or the snippet is grey |
| `scope`, `include`, `exclude`, `isFileTemplate` | they are about the file that is open in the editor | the snippet works everywhere, and its row names the language |

```jsonc
{
  "Reply": {
    "prefix": "reply",
    "body": ["${1|Dear,Hello|} ${2:name}", "", "$0", "", "Kind regards", "Ada"],
    "description": "An answer to a mail"
  }
}
```

## Which one to use

| | For |
|---|---|
| Shell Commands | one quick line, in the background |
| Your Actions | something done with a text, a file or a link (`cmd+k`) |
| `runCommands` | several commands on one key |
| Tasks | what needs a terminal, a folder, variables or an order |

Questions (`${input:…}`, `${pick:…}`) will also work in Your Actions, and in the `args` of a list. In the `cmd` of a list they are shown as a mistake, as it also runs while you type.

## Titles

| Now | Then |
|---|---|
| Tasks: Run Task | Tasks: Run My Task… |
| Project: Run Task… | Tasks: Run Project Task… |
| VS Code: Run Task… | VS Code: Show Task Menu… |

Open: "VS Code: Run Project Task…". VS Code gives the task to the window that was used last, which can be another project. So our extension would have to check the folder. Set aside by the owner.

## For who builds it

- `lib/jsonc.js` keeps `parse(text)` and uses the vendored `lib/jsonc-parser/` inside. A mistake is said with line and column. Our own 50 lines go.
- Changed decision: [log.md](log.md), 2027-01-01, "Full integrations belong in Spoons or apps". Snippets gets VS Code's files and syntax. Expansion while typing stays with the Spoon.
- What changes for a person: an argument without a space is no longer quoted, as in VS Code, so `*.txt` and `$HOME` work in it. `snippets.snippets` ends; what is in it is named as a problem with the way to move it.
- Checked on VS Code's pages on 2027-01-02: [tasks](https://code.visualstudio.com/docs/debugtest/tasks), [schema](https://code.visualstudio.com/docs/reference/tasks-appendix), [variables](https://code.visualstudio.com/docs/reference/variables-reference), [snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets).
  Read in the code of VS Code 1.151.1, as the pages do not say it: a failed task stops the rest; the quoting; `npm`'s `path`; `close`, `detail`, `icon`; which window gets an address. Not tried in a window: the last one.
- Order of work: `env` with its regression test; the one reader; tasks; titles and questions; snippets.
