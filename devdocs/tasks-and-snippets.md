# Tasks and snippets, as in VS Code

Agreed with the owner and built on 2027-01-02 (0.158.0). How a person uses it is in [the page of Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), and the contract is in [design.md](design.md). Nothing was seen on screen yet but the settings window, in a browser.

**The rule:** both files mean what they mean in VS Code. A file from VS Code works here unchanged. This page lists only where we add something, and what cannot work.
A field that cannot work is never ignored silently: you read which one and why.

## Tasks

`tasks.json` beside `settings.json` holds your own tasks. `.vscode/tasks.json` holds those of a project, and runs only after you said that you trust it.

**As in VS Code:** `shell`, `process` and `npm`; `args` with `strong`, `weak` and `escape`, and the same quoting without them; `cwd`, `env` and `shell`; `dependsOn` in parallel or in sequence;
`inputs`; `osx`; `detail`, `hide` and `icon`; `group`, with Run Build Task and Run Test Task; a closed, new or hidden terminal (`close`, `panel: "new"`, `reveal`).

**What we add**, in your own file only, as a project's file can come from someone else:
- The type `commandLayer` runs a command of the launcher, and the type `open` opens an address or a file.
- `${url}`, `${clipboard}` and the other context keys.
- `match` and `when`: for which item, and under which condition, a task is offered.

### A task that needs something is an action

VS Code fills `${file}` from the editor. Here it is the **item**, so a task says by its variables what it needs:

| In the task | It needs | Offered on |
|---|---|---|
| `${file}`, `${fileBasename}`, `${fileDirname}`, … | a file | a file's row |
| `${workspaceFolder}` | a project or a folder | a project's or a folder's row |
| `${selectedText}` | a text | a text's row, and the selected text |
| `${url}` | a link | a link's row, and the page in front |
| none of them | nothing | the first list only |

- On such a row, `cmd+k` shows the task, and `cmd+.` shows it for what is in front.
- Started from the first list or a key, it asks: "Which file", with the search for files. It does not ask when something of that kind is in front.
- This also works for a project's tasks: `python ${file}` runs on a file of that project.
- What an item or the screen gives is always quoted, so that it cannot run as a command.

So **Your Actions become tasks**, and the setting `actions.own` ends. There is one file, one form and one engine for both:

```jsonc
{ "label": "Count Lines", "type": "shell", "command": "wc -l ${file}", "presentation": { "reveal": "never" } },
{ "label": "Open Ticket", "type": "open", "command": "https://example.com/browse/${0}", "match": "[A-Z]+-[0-9]+" }
```

With `match`, `${0}` is what was found and `${1}` its first group, as in `actions.own` today. Without a variable that says more, `match` is about a text.

### A task is a command

Each task in your own `tasks.json` **becomes a command** of the launcher, as the entries of `sites/` already do. `tasks.json` is the place where you write your own commands, in VS Code's form.

- "Count Lines" gets the id `tasks.countLines`. What a command can have, it has: a key, an alias, a switch, the palette, a place in `runCommands`, an address, being said by voice.
- `${file}` is then an argument of the kind file. The launcher already offers a command on the rows that fit its argument, and asks for the one that is missing. So the plugin needs no list of actions of its own.
- `tasks.runTask` with a label stays, as VS Code's keybindings are written that way.
- A new label is a new id, so a key on the old one is shown as a problem.
- A project's tasks do not become commands: they change with the project and need your trust. They stay a list, behind Run Project Task….

**The words.** Everything that runs is a **command**. A **task** is a command that you or a project wrote in a `tasks.json`. The **actions** of a row are the commands that fit it (`cmd+k`). "Your Actions" goes as a name.

### What cannot work

| | Why | What happens |
|---|---|---|
| `${lineNumber}`, `${columnNumber}`, `${config:…}`, `${command:…}` | only an editor knows them | the task is grey |
| types of extensions, such as `typescript` | the extension makes the command | the task is grey |
| waiting for a task that never ends (`isBackground`) | VS Code reads its output for a sign | the task is grey; alone it runs |
| `password: true` in an input | the answer would be seen in the terminal | the task is grey |
| `problemMatcher`, `runOptions`, the rest of `presentation` | there is no Problems list and no panel | the task runs, and the field is named |

### Order

One that fails stops the rest, as in VS Code. VS Code owns its terminal and is told when a program ends. Terminal and WezTerm do not tell us. So:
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
The snippets from VS Code's own folder are there too, unless `"snippets.includeVSCode": false` (owner, 2027-01-02: "include vscode snippets by default"). They are only read.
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

**On a file:** a snippet with `TM_FILENAME`, `TM_FILEPATH` or `TM_DIRECTORY` needs a file, as a task does. It is offered on a file's row and can be copied there, such as
`[${TM_FILENAME_BASE}](${TM_FILEPATH})`. `include` and `exclude` say for which files. Any other snippet does not look at the item.

**Of a project** (owner, 2027-01-02: "yess add them"): `.vscode/*.code-snippets`, on the project's row and on its files, only read. Not in the first list, as the launcher has no open project.

**What differs**

| | Why | What happens |
|---|---|---|
| tab from gap to gap | the launcher cannot follow the cursor in another app | it asks for all gaps first, in one window, then pastes |
| `TM_LINE_NUMBER`, `WORKSPACE_NAME` (outside a project's own snippets) and others of an editor | there is no editor | its default, or the snippet is grey |
| `scope` | it is the language in the editor | the snippet works everywhere, and its row names the language |
| `isFileTemplate` | New File from Template… has its own folder | the field is named |

```jsonc
{
  "Reply": {
    "prefix": "reply",
    "body": ["${1|Dear,Hello|} ${2:name}", "", "$0", "", "Kind regards", "Ada"],
    "description": "An answer to a mail"
  }
}
```

## In the settings window

Both get a page: a list of the entries, each with its fields, and a button to add one. The window draws such lists already, from a description of the fields; tasks and snippets only need that description.
- Writing goes into `tasks.json` and the snippet files, and comments in them stay. Today the window writes two files only, so this part is new.
- The common fields are drawn: name, type, command, folder, variables, order, and where the output goes. What is rare stays in the file and is shown as text.
- Snippets of VS Code are shown and not changed.
- The same description gives an editor its completion for the two files.

## Which one to use

| | For |
|---|---|
| Shell Commands | one quick line, in the background |
| `runCommands` | several commands on one key |
| Tasks | what is done with an item (`cmd+k`), or needs a terminal, a folder, variables or an order |

Tasks ask through `inputs`. Questions (`${input:…}`, `${pick:…}`) will also work in the `args` of a list. In the `cmd` of a list they are shown as a mistake, as it also runs while you type.

## Titles

| Now | Then |
|---|---|
| Tasks: Run Task | Tasks: Run My Task… |
| Project: Run Task… | Tasks: Run Project Task… |
| VS Code: Run Task… | VS Code: Show Task Menu… |

Open: "VS Code: Run Project Task…". VS Code gives the task to the window that was used last, which can be another project. So our extension would have to check the folder. Set aside by the owner.

## For who changes it

- Built a little differently: a snippet for a file has two commands of its own, Insert and Copy Snippet for File…. An editor gets a schema for `tasks.json` only, as VS Code knows `*.code-snippets` itself.
- `lib/jsonc.js` keeps `parse(text)` and uses the vendored `lib/jsonc-parser/` inside. A mistake is said with line and column. Our own 50 lines go.
- Changed decision: [log.md](log.md), 2027-01-01, "Full integrations belong in Spoons or apps". Snippets gets VS Code's files and syntax. Expansion while typing stays with the Spoon.
- What changes for a person: an argument without a space is no longer quoted, as in VS Code, so `*.txt` and `$HOME` work in it. `snippets.snippets` and `actions.own` end; what is in them is named as a problem with the way to move it. The plugin Your Actions keeps only Add to the Right-Click Menu, which moves to Tasks.
- Checked on VS Code's pages on 2027-01-02: [tasks](https://code.visualstudio.com/docs/debugtest/tasks), [schema](https://code.visualstudio.com/docs/reference/tasks-appendix), [variables](https://code.visualstudio.com/docs/reference/variables-reference), [snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets).
  Read in the code of VS Code 1.151.1, as the pages do not say it: a failed task stops the rest; the quoting; `npm`'s `path`; `close`, `detail`, `icon`; which window gets an address. Not tried in a window: the last one.
- A quoted value has to fit its place: VS Code's files often have `"python \"${file}\""`. So `lib/fill.js` writes a value inside quotes for these quotes, where it refuses it now. It still refuses backticks, `$(…)` and a here-document.
- Order of work: `env` with its regression test; the one reader; tasks; tasks on an item, and the end of `actions.own`; titles; snippets; the settings window last, as it only draws what is there.
