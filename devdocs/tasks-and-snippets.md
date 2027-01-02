# Tasks and snippets in VS Code's shape

A proposal. Nothing of it is built. What is built moves to [design.md](design.md), and its reasons to [log.md](log.md).

How each statement about VS Code was checked, on 2027-01-02:
**P** on a page of its documentation ([tasks](https://code.visualstudio.com/docs/debugtest/tasks), [schema](https://code.visualstudio.com/docs/reference/tasks-appendix),
[variables](https://code.visualstudio.com/docs/reference/variables-reference), [snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets));
**C** in the code of VS Code 1.151.1 on this Mac; **?** not checked.

## The rule for both files

A field is one of three, and a table in the code says which. Nothing is ignored silently.

| | Your own file | A project's file |
|---|---|---|
| taken | it works | it works |
| no effect here | the entry works, and a problem names the field | the entry works, and its row names the field |
| refused, or unknown to us | the entry is left out, and a problem says why | the row is grey and says why |

`windows` and `linux` are no mistake: they are for other systems.

## tasks.json

Two files: your own, beside `settings.json`, and a project's `.vscode/tasks.json`, which runs only after you said that you trust it.

| VS Code has | We have | Proposal |
|---|---|---|
| `label`, `command`, `args` (also `{ value, quoting }`) P | yes; `quoting` is ignored silently, each argument is one quoted word | take; `quoting: "strong"` is what we do, `escape` and `weak` have no effect and are named |
| `type`: `shell`, `process` P | yes | take |
| `type: "npm"` with `script` P and `path` C | refused | take, in both files: `npm run <script>`, or pnpm, yarn or bun by the lock file. In your own file it needs `options.cwd` |
| other types: `typescript`, `gulp`, those of extensions P | refused | refuse: only VS Code knows them. With the bridge on, the row offers "Run in VS Code" |
| **new:** `type: "commandLayer"` | - | your own file only. `command` is a command's id, `args` its arguments. In a project's file it is refused, as that file can come from someone else |
| `options.cwd` P | yes | take |
| `options.env` P | **ignored silently** | take; a value has to be a text |
| `options.shell` P | ignored silently | take `executable` and `args` |
| `dependsOn`: a label or a list C | refused | take, see below |
| `dependsOn`: an object that names a task of an extension C | refused | refuse |
| `dependsOrder`: `parallel` (default) or `sequence` C | refused | take both |
| `isBackground`, a task that does not end P | ignored silently | take alone, in the terminal. Refused when another task waits for it: VS Code needs a `problemMatcher` for that |
| `osx` in a task C, and for the whole file P | in a project's task only | take in both files and both places |
| `options` and `presentation` for the whole file P | ignored silently | take, a task's own win |
| `inputs`: `promptString`, `pickString`, with `default` and `password` P | project only; `default` and `password` ignored silently | take in both files. `password` is refused: the answer would stand in the terminal |
| an input of the type `command` P | refused | refuse |
| `presentation.reveal` P | ignored silently | take: `always` is the terminal, `never` runs in the background, `silent` too, and shows a window when it fails |
| `presentation.close` C, `panel: "new"` P | ignored silently | take: the window closes at the end; a new window |
| the rest of `presentation` P | ignored silently | no effect: it is about VS Code's panel |
| `detail` C, `hide` P | ignored silently | take: the row's second line; no row, but others can depend on it |
| `icon` (a codicon) C, `group`, `problemMatcher`, `runOptions` P | ignored silently | no effect |
| `${workspaceFolder}`, `${userHome}`, `${cwd}`, `${/}` P | in a project | take in a project. In your own file only `${userHome}` and `${/}`, as there is no project |
| `${env:NAME}` P | refused | take; refused when Hammerspoon has no such variable, as it does not see what `.zshrc` sets. `${NAME}` is left to the shell |
| `${selectedText}` P | refused | take in your own file, from the app in front, with `${clipboard}` and every other context key, each as one quoted word. Never in a project's file |
| `${file}`, `${lineNumber}`, `${config:…}`, `${command:…}` P | refused | refuse: only VS Code knows them |

An answer to an `input` goes in as it is, as in VS Code, so an option can be two words such as `--force --all`.
Everything that you did not type yourself is quoted.

### Order, and waiting for a terminal

As VS Code does (C): one that fails stops the rest, and the task itself does not run. The text of its documentation does not say this.

- **In sequence, terminal tasks that follow each other share one window.** They become one command line joined with `&&`, each in a shell of its own with its folder and variables. Nothing has to wait.
- **When something else comes after a terminal task**, the command line writes its exit code into a file in the temporary folder as its last step, also when you close the window. The launcher looks for the file twice a second. A reload of Hammerspoon ends the waiting, and the rest does not run.
- **In parallel**, each terminal task has its own window, and the task itself waits for all of them in the same way.
- A circle, a label that is not there, and a task that waits for one with `isBackground` are refused.

Example, your own `tasks.json`:

```jsonc
{
  "version": "2.0.0",
  "inputs": [{ "id": "where", "type": "pickString", "description": "Where to", "options": ["test", "live"] }],
  "tasks": [
    { "label": "Build site", "type": "shell", "command": "make html", "hide": true,
      "options": { "cwd": "~/Code/site", "env": { "MODE": "production" } } },
    { "label": "Upload site", "type": "shell", "command": "./upload ${input:where}", "options": { "cwd": "~/Code/site" }, "hide": true },
    { "label": "Publish site", "detail": "Build, upload, then play music",
      "type": "commandLayer", "command": "media.playPause",
      "dependsOn": ["Build site", "Upload site"], "dependsOrder": "sequence" }
  ]
}
```

## Which one to use

| | Use it for | Started from | Shows |
|---|---|---|---|
| Shell Commands (`shell.commands`) | one line that is quick | its row, a key | its last line, or a window |
| Your Actions (`actions.own`) | something done **with** a text, a file or a link | `cmd+k`, `cmd+.` | as the command it runs |
| `runCommands` | several commands on one key, without a name | `keybindings.json` | nothing of its own |
| Tasks (`tasks.json`) | what needs a terminal, a folder, variables, or an order | its row, a key | the terminal |

Nothing is taken away. An own action that needs more runs a task: `"command": "tasks.runTask"`.

**Questions in own actions and lists** (a roadmap item of its own, closed by this):
- `actions.own`: `${input:…}` and `${pick:…}` ask, in `open`, `cmd` and `args`. A question that is left runs nothing.
- `shell.lists`: they ask in `args`, after a row is picked. In `cmd` they are a problem when the settings are read: the list is also filled while you type its prefix, and nothing can ask then.

## Titles

The ids stay.

| Now | Proposal | Id |
|---|---|---|
| Tasks: Run Task | Tasks: Run My Task… | `tasks.runTask` |
| Project: Run Task… | Tasks: Run Project Task… | `tasks.runProjectTask` |
| VS Code: Run Task… | VS Code: Show Task Menu… | `vscode.runTask` |
| VS Code: Run Task by Name… | unchanged | `vscodebridge.runTask` |
| - | VS Code: Run Project Task… | `vscodebridge.runProjectTask` |

### Which window gets a task

Read in VS Code's code (C), not tried in a window:
- A `vscode://` address goes to the **window that had the focus last**. With `windowId=<number>` in it, it goes to that window, but nothing outside knows the number.
- `workbench.action.tasks.runTask` with a label runs the first task of that name in the window. So a wrong window runs the "Build" of another project. When there is none, it shows its menu.
- A window that has just opened drops the command without a word until its tasks are restored.

So `code <folder>` and then the address works when the project is open, and can do nothing when it is not.
**Proposal:** our extension gets one command, `commandLayer.runTask` with a folder and a label. It waits for the tasks, looks only in
that folder, and says so when the window has another folder. The launcher opens the folder first and then sends the address.
This is a change in `vscode-command-layer-extension` and a release of it. An older extension shows its own message that the command is not there.

## Snippets

Past decision: "Full integrations belong in Spoons or apps" ([log.md](log.md), 2027-01-01) left Snippets a small plugin that pastes, and
expansion while typing to the Spoon Snippets of treyg. The owner asked for a second look.

| Way | For | Against |
|---|---|---|
| The launcher expands while you type | one tool | it has to read every key you press, in every app, all the time. The Spoon does this already, and two of them would both answer |
| A Spoon of our own | the same, alone | a second Spoon beside a good one |
| **VS Code's files in today's plugin, and the Spoon as the trigger** | VS Code's syntax; no second reader of keys | expansion needs the Spoon |

**Proposal: the third.** The old decision holds for reading keys, and is changed for the rest: the launcher reads VS Code's files and fills them itself.
- Files: `snippets/*.code-snippets` in the person's folder, each with any number of snippets. The setting `snippets.snippets` stays as it is, with the launcher's placeholders, for a short text written in the settings window.
- Tab stops cannot work in another app, as the launcher cannot follow the cursor there. So they become questions, all in one window, before the text is pasted.
- The Spoon reads its list anew at each key (read in its code). The launcher adds an entry for each `prefix`. The Spoon takes the prefix away, and the launcher inserts the snippet, with its questions. So `;sig` works in every app once the Spoon is loaded.
- The Spoon expands a prefix in the middle of a word too: `for` would fire in "before". So only a prefix that starts with a sign, such as `;` or `!`, is given to it. Every prefix finds its snippet in the launcher.

| VS Code has | We have | Proposal |
|---|---|---|
| the name, `body` as a text or lines, `description` P | `title`, `body` | take |
| `prefix`: one or several P | - | take: a search word, and a trigger through the Spoon |
| `$1`, `${1:name}`, the same number twice P | `${input:name}` | take as questions: the placeholder is the suggested answer, one answer for each number |
| `${1\|one,two\|}` P | `${pick:one,two}` | take as a choice |
| `$0`, the last place of the cursor P | - | take: the launcher presses the left arrow after pasting. Without `$0` the cursor is at the end |
| a placeholder in a placeholder P | - | refuse in the first version: one question would depend on another |
| `TM_SELECTED_TEXT`, `CLIPBOARD`, `CURRENT_…`, `RANDOM`, `RANDOM_HEX`, `UUID` P | `${selectedText}`, `${clipboard}`, `${date:…}` | take, and every context key under its own name, such as `${pageTitle}` |
| `TM_FILENAME`, `TM_LINE_NUMBER`, `WORKSPACE_…`, `LINE_COMMENT` and the others of an editor P | - | refuse, unless a default is given: `${TM_FILENAME:untitled}` |
| a name that nobody knows becomes a placeholder P | empty | refuse: in a file of your own it is a typing mistake |
| changes: `${1/regex/format/options}`, `/upcase`, `/camelcase`, `:+`, `:?`, `:-` P | `:/upcase`, `:/trim` | take all |
| `\$`, `\}`, `\\` P | - | take |
| `scope`, `include`, `exclude` P | - | no effect: they are about an editor's language and file |
| `isFileTemplate` P | `templates/` | no effect: New File from Template… does this |
| a file for one language, and a project's file P | - | leave out: they are for code in the editor |

Example, `snippets/mail.code-snippets`:

```jsonc
{
  // `;reply` in any app with the Spoon, or "Reply" in the launcher
  "Reply": {
    "prefix": [";reply", "answer"],
    "body": ["${1|Dear,Hello|} ${2:name}", "", "$0", "", "Kind regards", "Ada, ${CURRENT_DATE} ${CURRENT_MONTH_NAME}"],
    "description": "An answer to a mail"
  }
}
```

## One reader for JSON with comments

`lib/jsonc.js` keeps its name and its one function `parse(text)`, which gives `{ value, error }`, so nothing that uses it changes. Inside, the
vendored `lib/jsonc-parser/` reads the text, and the 50 lines of our own that take comments out go.
- The library gives a number and a place, no text. We write the texts, with line and column: `line 3, column 8: a comma is missing`. Only the first mistake is shown, as the others follow from it.
- This is clearer than now: today the text comes from the engine, and its words differ between Node and Hammerspoon.
- Stays: a comma at the end is allowed, a file of only comments is empty and no mistake, and a mistake gives no half-read value.

## Order of the work

Each is a commit, or a few, with tests and documentation.
1. `env` and a regression test; then the table of fields, so that nothing is silent.
2. The one reader.
3. Tasks: inputs, `osx`, `npm`, `presentation`, the type `commandLayer`, then the order.
4. Titles; questions in own actions and lists.
5. Snippet files, then the prefixes through the Spoon.
6. VS Code: Run Project Task…, after the extension has its command.
