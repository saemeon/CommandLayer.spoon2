# Write a plugin

A plugin is a bridge: it connects a tool that can already do the job, such as an app, a command line program, a website or Hammerspoon itself, to the launcher. What no tool does yet is better as a [Spoon](spoon.md#from-a-plugin-to-a-spoon).

[How it works](../use/how-it-works.md) explains the parts and how they fit together. A plugin can have three things:

- A **command** for one thing to do. It is found by name and can have a key.
- A **source** with a list for things to choose from, such as files. Commands act on them.
- A [panel](more.md#a-panel-show-a-state-and-change-it) to show a state and change it, such as a volume. What it does is not found by name, so add a command for that.

On the screen and in the code, an item of a list is a row. The code calls a list a picker.

A plugin is one JavaScript file in the `plugins/` folder of your configuration. This one lists the Markdown files of a folder under the prefix `journal ` and opens the one you pick. Save it as `~/.config/Hammerspoon2/commandlayer/plugins/journal.js`, and make the folder `plugins/` if it is not there. Make the folder `~/Journal` too, with a file such as `today.md` in it. Then run `Hammerspoon: Reload` and type `journal `.

```js
module.exports = (cl) => {
    const folder = () => cl.host.expand(cl.setting("folder"))
    return {
        name: "journal",
        displayName: "Journal",
        description: "Lists the notes of a journal.",
        configuration: {
            folder: { type: "string", default: "~/Journal", description: "The folder with the notes." },
        },
        pickers: [{ name: "journal", title: "Journal", prefix: "journal ", placeholder: "Open a note" }],
        sources: {
            journal: {
                mode: "list",
                pickers: ["journal"],
                rows: () => cl.host.fs.list(folder()).filter((name) => name.endsWith(".md")).map((name) => {
                    const path = `${folder()}/${name}`
                    return { kind: "file", id: path, path, label: name, icon: { file: path }, command: "files.open" }
                }),
            },
        },
        commands: [
            { id: "journal.openFolder", title: "Open Folder", category: "Journal", run: () => { cl.host.open(folder()) } },
        ],
    }
}
```

- `pickers` declares a list and its prefix. A source gives the rows, and names the lists that show them.
- With `mode: "list"` the source is asked once when the list opens, and the launcher filters its rows. With `"search"` it is asked again for each letter typed.
- `command` is what runs when the row is picked. `files.open` comes from the plugin Files.
- The rows have the [kind](../use/how-it-works.md#the-parts) `file`, so `cmd+k` offers the commands on a file, such as `Copy Path` and `Reveal in Finder`.
- `presenter: "grid"` in the entry of `pickers` draws the list as a grid, if the Spoon RichChooser is loaded.
- `"journal.folder"` in `settings.json` sets another folder.
- A mistake in the plugin is shown in an alert.

For the settings window, a plugin can also say what it is about and what it needs: `categories: ["Text"]`, `permissions: { Automation: "of Notes" }`, `privacy: "The text goes to example.com."`, and its `author` and `version`. All are optional.

## Try it

1. Save the file and run `Hammerspoon: Reload`. `Command Layer: Reload` reads only your settings again.
2. A mistake in the declaration is in an alert, and later under `Show Problems`.
3. Errors while it runs are in Hammerspoon's console. The commands of the plugin [Developer Tools](https://saemeon.github.io/CommandLayer.spoon2/plugin-developer.html) show the log, the value of each context key, and which source is slow.

You can check the declaration before you load it, with [Node](https://nodejs.org) and without Hammerspoon:

```sh
node ~/.config/Hammerspoon2/Spoons/CommandLayer.spoon2/check.js --plugin journal.js
```

This runs the code of the file, but none of its commands, and says what the launcher would say. If the plugin asks for a part of `cl.host` while it loads, the check ends with a warning, as most of `cl.host` is there only in Hammerspoon.

You can also [test a plugin without Hammerspoon](contributing.md#a-plugin-of-your-own), in a clone of the repository. `tests/fakehost.js` stands in for the Mac there, and each file in `tests/` is an example.

## Commands on a row

`cmd+k` offers a command on a row when one of its arguments accepts the kind of the row. This one is under `cmd+k` on every file, whichever plugin found the file:

```js
module.exports = (cl) => ({
    name: "count",
    commands: [{
        id: "count.lines", title: "Count Lines", category: "Files",
        args: { file: { kind: "file", placeholder: "Which file" } },
        run: async ({ file }) => {
            const { code, stdout } = await cl.exec("/usr/bin/wc", ["-l", file.path])
            cl.alert(code === 0 ? `${Number.parseInt(stdout, 10)} lines` : "Could not read the file")
        },
    }],
})
```

- `file` is the row, with the fields that its source gave it.
- Without a file, the launcher asks for one. It lists the rows of the sources that say `kinds: ["file"]`. Give your own source `kinds` too if commands should find its rows.
- With `canPickMany: true` beside `kind`, the command also takes several [selected rows](../use/actions.md#several-rows-at-once). `file` is then always a list.

## Questions, keys and a search

This plugin asks for a text and for a choice, has a key, and lists what a program finds for each letter that you type:

```js
module.exports = (cl) => ({
    name: "pad",
    keybindings: [{ key: "ctrl+alt+n", command: "pad.add", global: true }],
    commands: [{
        id: "pad.add", title: "Add to a Pad", category: "Pad",
        args: {
            text: { text: true, placeholder: "What to write" },
            pad: { placeholder: "Which pad", options: ["Work", "Home"] },
        },
        confirm: ({ pad }) => pad === "Work" ? "Write this to the pad of your work?" : null,
        after: "stay",
        run: ({ text, pad }) => { cl.alert(`${pad}: ${text}`) },
    }],
    pickers: [{ name: "manuals", title: "Manuals", placeholder: "Find a manual" }],
    sources: {
        "pad.manuals": {
            mode: "search",
            pickers: ["manuals"],
            rows: async (query, ctx, signal) => {
                if (query.trim().length < 3) return []
                const { code, stdout } = await cl.exec("/usr/bin/man", ["-k", query.trim()], { signal })
                return code === 0 ? stdout.split("\n").filter(Boolean).slice(0, 50).map((line) => ({ label: line })) : []
            },
        },
    },
})
```

- `args` are asked in their order. `text: true` takes what the user types, and `options` is a list, or a function that gives one. An argument that a key or another command gives is not asked for.
- `confirm` gives a question to answer with yes or no before the command runs, or `null` for none.
- `after: "stay"` keeps the launcher open. Without it, the launcher closes before the command runs.
- `keybindings` are the keys that the plugin ships. With `global: true` a key works in every app; without it, only while the launcher is open. A user can change it in `keybindings.json`.
- The ids of commands and sources start with the name of the plugin.
- With `mode: "search"`, `signal` ends the program when the user types on. Give it to `cl.exec`.

## A command that opens a list

This command asks for the beginning of a word, and opens a list with the words that it finds:

```js
module.exports = (cl) => ({
    name: "words",
    commands: [{
        id: "words.find", title: "Find Words…", category: "Words",
        args: { start: { text: true, placeholder: "How does the word begin" } },
        run: ({ start }) => cl.executeCommand("quickOpen", { picker: "words", query: start }),
    }],
    pickers: [{ name: "words", title: "Words", placeholder: "Type the beginning of a word" }],
    sources: {
        "words.found": {
            mode: "search",
            pickers: ["words"],
            rows: async (query, ctx, signal) => {
                if (!query.trim()) return []
                const { stdout } = await cl.exec("/usr/bin/look", [query.trim()], { signal })
                return stdout.split("\n").filter(Boolean).slice(0, 50).map((word) => ({ label: word, command: "system.copy", args: { text: word } }))
            },
        },
    },
})
```

- `quickOpen` opens the list that `picker` names, with `query` as its text. The source gets this text and finds the rows.
- The text stays in the field, so the user can go on typing there.
- A pick copies the word, with a command of the plugin System.

## Names and titles

- A title is shown after its category, as in `Journal: Open Folder`. Leave the category out when it would repeat the title. The shipped plugins spell titles, settings and ids as VS Code does: Color, Center, Maximize.
- `first: true` puts a command before the others with `cmd+k`. Use it only for what the user wrote.
- A command whose title starts with "New", or with `"new"` in its `keywords`, is also in the list **New**.

## Settings of a plugin

`configuration` declares the settings of a plugin. The setting `folder` of the plugin `journal` is `"journal.folder"` in `settings.json`, and `cl.setting("folder")` reads it. The declaration also gives the control in the settings window, the check of the file and the completion in an editor:

```js
configuration: {
    folder: { type: "string", default: "~/Journal", description: "The folder with the notes." },
    newestFirst: { type: "boolean", default: true, description: "Shows the newest note first." },
    most: { type: "integer", default: 50, minimum: 1, description: "How many notes are shown." },
    openWith: { type: "string", default: "editor", enum: ["editor", "terminal"], description: "What opens a note." },
    templates: {
        type: "array", default: [], description: "Texts to start a note with.",
        items: {
            type: "object", required: ["title"],
            properties: {
                title: { type: "string", description: "The name of the template." },
                text: { type: "string", editPresentation: "multilineText", description: "What the note starts with." },
            },
        },
    },
},
```

This gives a text field, a switch, a number field, a menu, and a list of entries with a form for each. The words are those of VS Code's settings (JSON Schema). Only `type` is required; a list or an object that does not say what it holds is shown, and changed in the file. All forms are in the [plugin reference](reference.md#settings-of-a-plugin).

- **A list in a file of its own.** `files: { entries: { file: "journal.json", path: ["entries"], type: "array", items: { … } } }` gives the same rows on the page of your plugin, and the window writes them into `journal.json` beside `settings.json`. Your plugin reads the file itself. Tasks and Snippets work this way.
- **A setting that you take out.** `endedSettings: { "journal.path": "the folder is journal.folder now" }` tells a user who still has it what to do.

## What `cl` offers

A plugin is a function that gets `cl`, its way to the launcher. These are the parts that most plugins need.

**Properties**

| Property | What it is |
| --- | --- |
| `cl.host` | What the Mac offers: `cl.host.fs` for files, `cl.host.clipboard`, `cl.host.applications`, `cl.host.windows`, `cl.host.open(target)` and more. |

**Methods**

| Method | What it does |
| --- | --- |
| `cl.setting(key)` | Gives a setting of the plugin. Call it when you need the value, not while the plugin loads. |
| `cl.secrets.get(key)` | Gives a promise of a [secret setting](more.md#keys-and-passwords), or of nothing while it is not set. |
| `cl.exec(command, args, options)` | Runs a program. Gives a promise of `{ code, stdout, stderr }`. It does not throw when the program fails, so check `code`. `options` can have `cwd`, `input`, `env` and `signal`. |
| `cl.executeCommand(id, args)` | Runs a command, of any plugin. Gives a promise of its result, or of nothing when it failed, which the user has read in an alert by then. |
| `cl.alert(text)` | Shows a text on the screen for a moment. |
| `cl.log(level, text)` | Writes a line to Hammerspoon's console. `level` is `"info"` or `"error"`. |
| `cl.invalidate(source)` | Says that the rows of a source have changed, so that an open list asks again. Without a source, all of the plugin. |
| `cl.contextValue(ctx, key)` | Gives a promise of the value of a [context key](more.md#what-a-command-needs), a named fact such as the selected text. `ctx` is the second argument of `run` and of `rows`. |
| `cl.theme()` | Gives the [theme of the launcher](more.md#follow-the-theme), for something that you draw. |
| `cl.problem(message)` | Adds a mistake in the user's settings to the list of problems. Found while the plugins load, it is in an alert; later, only `Show Problems` shows it. |

Your own plugin can use both `cl.host` and Hammerspoon's own `hs`, as you do in `init.js`, such as `hs.application.frontmost()`. With `cl.host` you can test the plugin without Hammerspoon. So the shipped plugins use only that.

All of them, and most of `cl.host`, are in the [plugin reference](reference.md#cl).

If you copy from a plugin that comes with the launcher, copy the helpers that it takes from `../lib/` too. That folder is only for the launcher's own plugins and can change at any time.

## Describe it in the file

A plugin is one file, and its documentation is in it, as with a Spoon: a comment at the top, in Markdown. What needs several files is better as [a Spoon](spoon.md#if-you-write-a-spoon).

```js
/**
 * Type `journal ` and a part of a name.
 *
 * ## Before you start
 *
 * Make the folder `~/Journal`.
 *
 * ## Another folder
 *
 * Set `journal.folder`.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-31): Finds notes in folders of the folder too.
 *
 * ## For keys and plugins of your own
 *
 * - `journal.openFolder` opens the folder.
 */
```

- First comes what a user needs to know to use it. The commands, lists, settings and requirements are added from the declaration, so do not repeat them.
- Add any section you like with `## `. The page shows it under its own title, in your order.
- Three titles have a place of their own, and all are optional:

| Section | What it is for | Where it goes |
|---|---|---|
| `## Before you start` | What a user does first, such as making a token | The page, after the requirements that the declaration names, and the settings window |
| `## Changelog` | The versions, the latest first. The first line has the plugin's `version` | The end of the page, also in the settings window |
| `## For keys and plugins of your own` | What others can use in a key or a plugin | The page, before the changelog |

The settings window reads the comment of a plugin of your own too. It shows paragraphs, lists, code, bold text and links to the web. The comment has to be the first thing in the file.

The website makes a page from the comment of each plugin that comes with the launcher: see [Contributing](contributing.md#the-page-of-a-shipped-plugin). A Spoon can have [such a page](spoon.md#a-page-for-your-spoon) too.

## In your `init.js`

A small plugin can stand beside your other Hammerspoon code, without a file of its own:

```js
const mine = {
    name: "mine",
    commands: [
        { id: "mine.center", title: "Center Window", run: () => { hs.window.focusedWindow()?.centerOnScreen() } },
    ],
}

hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    config: { plugins: [mine] },
    start: true,
})
```

- The command is found like any other, and can have a key, an alias and a place in the favourites.
- `run` can use everything that your `init.js` has loaded, such as another Spoon.
- A plugin that needs `cl` is a function, as in a file: `const mine = (cl) => ({ name: "mine", … })`.
- `plugins: [require("./journal.js")]` takes one from a file of your own choice.

## With a coding agent

There is a short page [for AI agents](../automate/agents.md). As plain text, with a list of what each page is for, it is <https://saemeon.github.io/CommandLayer.spoon2/llms.txt>. The agent then reads only the page that it needs. Start Claude Code in the folder of your configuration and ask, for example:

```text
Read https://saemeon.github.io/CommandLayer.spoon2/llms.txt and write a plugin that lists my notes.
```

Your own plugins need no clone. To change Command Layer itself, clone the repository, give `path` instead of `source` in `init.js`, and let the agent work in the clone. It finds the rules in `CLAUDE.md` and `AGENTS.md`, and the tests run without Hammerspoon. See [Contributing](contributing.md).

An agent can also run the commands of the launcher: see [Command line](../automate/command-line.md).

## Further pages

[More for your plugin](more.md) has panels, forms, previews, passwords and what a command needs. Every field is in the [plugin reference](reference.md). The plugins in [`CommandLayer.spoon2/plugins`](../../CommandLayer.spoon2/plugins) are further examples.
