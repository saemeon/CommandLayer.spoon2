# Writing a plugin

A plugin is a bridge: it connects a tool that can already do the job, such as an app, a command line program, a website or Hammerspoon itself, to the launcher. What no tool does yet is better as a [Spoon](#from-a-plugin-to-a-spoon).

[How it works](how-it-works.md) explains the parts and how they fit together. A plugin can have three things:

- A **command** for one thing to do. It is found by name and can have a key.
- A **source** with a list for things to choose from, such as files. Commands act on them.
- A [panel](#a-panel-show-a-state-and-change-it) to show a state and change it, such as a volume. What it does is not found by name, so add a command for that.

In the code, an item of a list is called a row, and a list a picker.

A plugin is one JavaScript file in the `plugins/` folder of your configuration. This one lists the Markdown files of a folder under the prefix `journal ` and opens the one you pick. Save it as `~/.config/Hammerspoon2/commandlayer/plugins/journal.js` and reload Hammerspoon.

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
- The rows have the kind `file`, so `cmd+k` offers the file actions on them, such as Copy Path and Reveal in Finder.
- `presenter: "grid"` in the entry of `pickers` draws the list as a grid, if the Spoon RichChooser is loaded.
- `"journal.folder"` in `settings.json` sets another folder.
- A mistake in the plugin is shown in an alert.

For the settings window, a plugin can also say what it is about and what it needs: `categories: ["Text"]`, `permissions: { Automation: "of Notes" }`, `privacy: "The text goes to example.com."`, and its `author` and `version`. All are optional.

## Describe it in the file

A plugin is one file, and its documentation is in it, as with a Spoon: a comment at the top, in Markdown. What needs several files is better as [a Spoon](#if-you-write-a-spoon).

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

- First comes what a person needs to know to use it. The commands, lists, settings and requirements are added from the declaration, so do not repeat them.
- Add any section you like with `## `. The page shows it under its own title, in your order.
- Three titles have a place of their own, and all are optional:

| Section | What it is for | Where it goes |
|---|---|---|
| `## Before you start` | What a person does first, such as making a token | The page, after the requirements that the declaration names, and the settings window |
| `## Changelog` | The versions, the latest first. The first line has the plugin's `version` | The page and the settings window |
| `## For keys and plugins of your own` | What others can use in a key or a plugin | The end of the page |

The settings window reads the comment of a plugin of your own too. It shows paragraphs, lists, code, bold text and links to the web. The comment has to be the first thing in the file.

### An example that is drawn

A code block `launcher` has what a person does, one step in each line. On the website it is a moving picture of the launcher, and elsewhere the steps can be read:

````
```launcher
# A sum is worked out while you type it
type 84 * 1.19 + 12
```
````

![84 * 1.19 + 12 is typed, and the result is a row](https://saemeon.github.io/CommandLayer.spoon2/example-calculator-1.svg)

- The line with `#` says what the picture shows.
- `type <text>` types letter by letter. `press <key>` takes `return`, `down`, `up`, `escape` or a key of the launcher such as `cmd+k`. The picture shows the key below the launcher.
- The real launcher plays it, without a Mac. So an example that no longer works is a failing test, and no picture is stored.
- The website keeps the picture as `example-<plugin>-<number>.svg`. So another page, also on GitHub, can show it like any picture.
- What the plugin reads from the Mac is made up, in `tools/examples/<plugin>.js`. [The one of Git](../tools/examples/git.js) shows how.

This is for the plugins that come with the launcher, as their pages are made from this repository.

For a plugin that comes with the launcher, [its page](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) is made from the comment when the website is built. Links are those of a page in `docs/plugins/`, such as `windows.md` or `../configuration.md`, and a line of the changelog has the form above. `npm run versions` refuses changed code without a new version.

A Spoon can have [such a page](#a-page-for-your-spoon) too.

## Actions on items

A command becomes an action of an item when one of its arguments accepts the kind of the item. This one is under `cmd+k` on every file, whichever plugin found the file:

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
- With `canPickMany: true` beside `kind`, the command also takes several rows selected with `tab`. `file` is then always a list.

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

- `args` are asked in their order. `text: true` takes what the person types, and `options` is a list, or a function that gives one. An argument that a key or another command gives is not asked for.
- `confirm` gives a question to answer with yes or no before the command runs, or `null` for none.
- `after: "stay"` keeps the launcher open. Without it, the launcher closes before the command runs.
- `keybindings` are the keys that the plugin ships. With `global: true` a key works in every app; without it, only while the launcher is open. A person can change it in `keybindings.json`.
- The ids of commands and sources start with the name of the plugin.
- With `mode: "search"`, `signal` ends the program when the person types on. Give it to `cl.exec`.

## Try it

1. Save the file and run "Reload".
2. A mistake in the declaration is in an alert, and later under "Show Problems".
3. Errors while it runs are in Hammerspoon's console. The commands of the plugin [Developer Tools](https://saemeon.github.io/CommandLayer.spoon2/plugin-developer.html) show the log, the value of each context key, and which source is slow.

To test a plugin without Hammerspoon, work in a clone of the repository: `tests/fakehost.js` stands in for the Mac, and each file in `tests/` is an example.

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
| `cl.secrets.get(key)` | Gives a promise of a [secret setting](#keys-and-passwords), or of nothing while it is not set. |
| `cl.exec(command, args, options)` | Runs a program. Gives a promise of `{ code, stdout, stderr }`. It does not throw when the program fails, so check `code`. `options` can have `cwd`, `input`, `env` and `signal`. |
| `cl.executeCommand(id, args)` | Runs a command, of any plugin. Gives a promise of its result, or of nothing when it failed, which the person has read in an alert by then. |
| `cl.alert(text)` | Shows a text on the screen for a moment. |
| `cl.log(level, text)` | Writes a line to Hammerspoon's console. `level` is `"info"` or `"error"`. |
| `cl.invalidate(source)` | Says that the rows of a source have changed, so that an open list asks again. Without a source, all of the plugin. |
| `cl.contextValue(ctx, key)` | Gives a promise of the value of a [context key](#what-a-command-needs), a named fact such as the selected text. `ctx` is the second argument of `run` and of `rows`. |
| `cl.theme()` | Gives the [theme of the launcher](#follow-the-theme), for something that you draw. |
| `cl.problem(message)` | Adds a mistake in the person's settings to the list of problems. Found while the plugins load, it is in an alert; later, only "Show Problems" shows it. |

In your own plugin, call Hammerspoon as you do in `init.js`, such as `hs.application.frontmost()`. `cl` is for the launcher. The shipped plugins use `cl.host` in place of `hs`, only so that they can be tested without Hammerspoon.

All of them, and most of `cl.host`, are in the [plugin reference](plugin-reference.md#cl).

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

This gives a text field, a switch, a number field, a menu, and a list of entries with a form for each. The words are those of VS Code's settings (JSON Schema). Only `type` is required; a list or an object that does not say what it holds is shown, and changed in the file. All forms are in the [plugin reference](plugin-reference.md#settings-of-a-plugin).

- **A list in a file of its own.** `files: { entries: { file: "journal.json", path: ["entries"], type: "array", items: { … } } }` gives the same rows on the page of your plugin, and the window writes them into `journal.json` beside `settings.json`. Your plugin reads the file itself. Tasks and Snippets work this way.
- **A setting that you take out.** `endedSettings: { "journal.path": "the folder is journal.folder now" }` tells a person who still has it what to do.

- **A list in a file of its own.** `files: { entries: { file: "journal.json", path: ["entries"], type: "array", items: { … } } }` gives the same rows on the page of your plugin, and the window writes them into `journal.json` beside `settings.json`. Your plugin reads the file itself. Tasks and Snippets work this way.
- **A setting that you take out.** `endedSettings: { "journal.path": "the folder is journal.folder now" }` tells a person who still has it what to do.

## What a command needs

`context` declares what is true on this Mac, and `requires` what has to be true before a command runs. This plugin needs the program `pandoc`, and one of its commands needs the VPN:

```js
context: {
    journalPandocInstalled: { title: "pandoc", instant: true, get: () => cl.host.hasProgram("pandoc"), hint: "brew install pandoc" },
    journalVpnOn: { title: "VPN", get: async () => (await cl.exec("vpn", ["status"])).code === 0, command: "journal.connect", hint: "open the VPN's app" },
},
requires: ["journalPandocInstalled"],
commands: [
    { id: "journal.connect", title: "Connect", category: "Journal", run: () => cl.exec("vpn", ["up"]) },
    { id: "journal.publish", title: "Publish", category: "Journal", requires: ["journalVpnOn"], run: () => { /* … */ } },
],
```

All plugins share the names of context keys, so start yours with the name of the plugin.

- `requires` of the plugin holds for all its commands, and `requires` of a command for that one.
- `command` names the command that makes it true. The launcher runs it, waits, and then runs yours. Without one, the person reads the `hint`.
- `instant: true` is for a `get` that answers at once, without a promise. While such a key is false, the command says what it needs and comes last in the list.
- For a value, write `"speakerSource == 'HDMI'"`. The key's command gets `HDMI` as its argument `value`.

More is in the [plugin reference](plugin-reference.md#what-a-command-requires).

## What `run` gives back

Most commands give back nothing. These three things mean something to the launcher:

- **An error that it throws** is shown in an alert.
- **`{ code }` with a number other than 0** says that it failed, as `cl.exec` does. `runCommands` stops there. Nothing is shown, so call `cl.alert` yourself.
- **An object with a `kind`**, such as the file that it made, goes to the next command of `runCommands`.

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

- The command is found like any other, and can have a key, an alias and a place in the favorites.
- `run` can use everything that your `init.js` has loaded, such as another Spoon.
- The ids start with the plugin's name.
- A title is shown after its category, as in "Journal: Open Folder". Leave the category out when it would repeat the title. The shipped plugins spell titles, settings and ids as VS Code does: Color, Center, Maximize.
- `first: true` puts a command before the others with `cmd+k`. Use it only for what the person wrote themself.
- `first: true` puts a command before the others with `cmd+k`. Use it only for what the person wrote themself.
- A command whose title starts with "New", or with `"new"` in its `keywords`, is also in the list **New**.
- A plugin that needs `cl` is a function, as in a file: `const mine = (cl) => ({ name: "mine", … })`.
- `plugins: [require("./journal.js")]` takes one from a file of your own choice.

## A panel: show a state and change it

A panel is a list whose rows show how something is and change it, such as the volume of a speaker. Describe it in the field `panel`; the launcher makes the list, its rows and the commands behind them:

```js
module.exports = (cl) => {
    const lamp = { on: false, level: 50 }
    return {
        name: "lamp",
        panel: {
            title: "Lamp", prefix: "lamp ",
            items: [
                { type: "toggle", id: "power", label: "Power", get: () => lamp.on, set: (on) => { lamp.on = on } },
                { type: "stepper", id: "level", label: "Level", step: 10, min: 0, max: 100, get: () => lamp.level, set: (level) => { lamp.level = level } },
                { type: "action", id: "reset", label: "Reset", run: () => { lamp.level = 50 } },
            ],
        },
    }
}
```

![The panel Keep Awake opens, and a time is picked](https://saemeon.github.io/CommandLayer.spoon2/example-keepawake-1.svg)

- `get` answers at once. To read the state from outside, such as from a device, give the panel a function `refresh`, and `every` for how many seconds until it reads again.
- When the state changes by itself, call `cl.invalidate()`, and an open list shows it.
- `type` is `status`, `toggle`, `choice`, `stepper`, `action`, `sub`, `each`, `group` or `from`. What each one takes is in the [plugin reference](plugin-reference.md#panel).

## Asking for several values

`form.open` shows one window with a field for each question. It gives the answers by name, or nothing when the form was left:

```js
const answers = await cl.executeCommand("form.open", {
    title: "New Note",
    fields: [{ name: "title", placeholder: "Title" }, { name: "kind", placeholder: "Kind", options: ["Idea", "Task"] }],
})
```

`value` stands in a field at first. A field with `optional: true` may stay empty.

`value` stands in a field at first. A field with `optional: true` may stay empty.

## Preview

`previews` gives what is shown beside the list for a kind of row: `{ text }`, `{ image: path }` or `{ icon }`. The person switches it on with `quickOpen.preview`. All plugins share the names of kinds, and the last preview for a kind counts, so give your rows a kind of their own.

```js
previews: { journalNote: ({ path }) => ({ text: cl.host.fs.read(path) }) },
```

## Follow the theme

What you draw can have the colours of the launcher's list. `cl.theme()` gives the theme that the person chose, with the colours of their `quickOpen.style` over it. Hand it to a Spoon that has an option `theme`, as those of [Spoons2](https://github.com/saemeon/Spoons2) do:

```js
run: () => { hs.spoons.KeyPanel.create({ title: "Tea", rows, theme: cl.theme() }).show() },
```

- Ask for it each time you open something, so a change in the settings shows at once.
- It is `{ extends, colors }`. `extends` is the name of a theme, a theme itself, or `{ dark, light }`. `colors` has only the colours that the person set.
- The Spoon finds the theme by its name, and picks dark or light. A name that it does not know makes it throw: catch that, tell the person with `cl.alert`, and go on without `theme`.
- A [presenter](plugin-reference.md#presenter) gets the same as `view.theme`.
- It is there without RichChooser, the Spoon that draws the list, too.

## A matcher for what you say

A matcher finds rows for a spoken sentence. It is a command that gets `{ text, guesses }`: the sentence as it was heard, and what else it may have been. It returns `{ rows, certain }`, the best row first, or nothing. With `certain: true` a single row runs at once; otherwise the person sees the list and picks. Each matcher prepares the sentence as it needs it.

```js
commands: [{
    id: "journal.match", title: "Find a Note in What Was Said", palette: false, after: "stay",
    run: ({ text }) => {
        const name = /^note (.+)/i.exec(text)?.[1]
        return name && { rows: [{ label: `New note: ${name}`, command: "journal.create", args: { name } }], certain: true }
    },
}, {
    id: "journal.create", title: "New Note", category: "Journal", args: { name: { text: true } },
    run: ({ name }) => { /* … */ },
}],
```

Add it to the order: `"voice.matchers": ["voice.matchName", "voice.matchList", "journal.match", "voice.matchPrefix"]`. Put `"fm.match"` last if the plugin Do What I Say is on.

## Keys and passwords

A key, a token or a password does not belong in `settings.json`. Declare it as a setting with `secret: true`, and read it with `cl.secrets.get`:

```js
module.exports = (cl) => ({
    name: "weather", displayName: "Weather",
    configuration: {
        token: { type: "string", secret: true, description: "The token from your account's page." },
    },
    commands: [{
        id: "weather.show", title: "Show Weather",
        run: async () => {
            const token = await cl.secrets.get("token")
            if (!token) return cl.executeCommand("weather.setToken")
            const input = `header = "Authorization: Bearer ${token}"\nurl = "https://example.com/today"\nmax-time = 10\n`
            const { stdout } = await cl.exec("/usr/bin/curl", ["--silent", "--config", "-"], { input })
            cl.alert(stdout)
        },
    }],
})
```

- The launcher adds two commands, here "Set Token…" (`weather.setToken`) and "Remove Token" (`weather.removeToken`), and buttons for both in the settings window. macOS asks for the value in a dialog that hides it.
- The value is in macOS's Keychain. It is in no file, and `cl.setting` does not give it. If a person writes it into `settings.json`, they see a mistake that does not repeat it.
- A secret is a setting of its own, with `type: "string"` and no `default`. It cannot be a part of a list or an object.
- Read it when you need it, and do not keep it, show it or log it. [`plugins/todoist.js`](../CommandLayer.spoon2/plugins/todoist.js) is a real example.
- Do not put it into the arguments of a program, where other programs see it. Give it to `curl` as input, with `--config -`, as here.
- **Every Spoon and every plugin that you load can read what Hammerspoon keeps in the Keychain.** Load only those that you trust. Other apps cannot read it.

## If you write a Spoon

A Spoon whose actions are enough needs no plugin: the launcher lists what it exports in `bindings`. Beside `pressed`, the launcher reads three fields. Hammerspoon knows `message` and ignores the other two.

```js
bindings: {
    confetti: {
        pressed: () => play("confetti"),
        message: "Confetti",
        icon: { symbol: "sparkles" },
        keywords: ["party", "celebrate"],
    },
},
```

- `message`: the name of the row, after that of the Spoon. Without one, the action's name is written as words.
- `icon`: `{ symbol }`, `{ app }`, `{ file }` or `{ path }`, as in a row of a plugin.
- `keywords`: other words that find it.

For a list, a [panel](#a-panel-show-a-state-and-change-it), a prefix, a ranker (what orders the rows) or a question of its own, let the Spoon bring a plugin in the field `commandLayer`. It is the same declaration as in a file, and the launcher loads it when the Spoon is loaded:

```js
module.exports = {
    lamps, turnOn,
    commandLayer: (cl) => ({
        name: "lamp",
        commands: [{
            id: "lamp.on", title: "Lamp On",
            args: { lamp: { title: "Lamp", options: () => lamps().map((lamp) => ({ label: lamp.name, value: lamp.id })) } },
            run: ({ lamp }) => turnOn(lamp),
        }],
    }),
}
```

- Keep what the Spoon does apart from how it looks in the launcher. `commandLayer` calls the Spoon; the rest of the Spoon does not know the launcher, and works without it.
- The plugin has its settings, its switch and its page in the settings window, like any other.
- A Spoon for several services can bring a plugin for each: `commandLayer: [(cl) => plex(cl), (cl) => radarr(cl)]`.
- The actions in `bindings` stay in the list too, and the texts, numbers and switches of the Spoon are [settings](configuration.md#other-spoons) also without a plugin.
- It does not matter whether the Spoon is loaded before or after the launcher.
- A name is used once. The first plugin with a name keeps it, in [the order of loading](how-it-works.md#loading), and a second one is shown as a problem.

## From a plugin to a Spoon

Ask: would someone use this on a hotkey, without the launcher? Then write that part without `cl`, as functions that call `hs` and give back a value. The plugin only connects them to the launcher. Such a part can become a Spoon at any time. A plugin that only lists things or passes them on needs none of this.

Here is a Spoon that keeps the Mac awake. `Caffeine.spoon2/init.js` does the work and does not know the launcher:

```js
let timer = null
let held = null
let changed = () => {}

const spoon = module.exports = {
    display: true,
    bindings: { toggle: { pressed: () => { held ? stop() : start() }, message: "Keep Awake" } },
    commandLayer: (cl) => require("./commandlayer.js")(cl, spoon),
    start, stop, isOn: () => held !== null, onChange: (fn) => { changed = fn }, shutdown: stop,
}

function start(minutes) {
    stop()
    const kind = spoon.display ? "display" : "systemIdle"
    if (!hs.power.preventSleep(kind)) return false
    held = kind
    if (minutes) timer = hs.timer.doAfter(minutes * 60, stop)
    changed()
    return true
}

function stop() {
    timer?.stop()
    timer = null
    if (held) hs.power.allowSleep(held)
    held = null
    changed()
}
```

`Caffeine.spoon2/commandlayer.js` is the plugin:

```js
module.exports = (cl, caffeine) => {
    caffeine.onChange(() => cl.invalidate())
    return {
        name: "caffeine", displayName: "Caffeine",
        description: "Keeps the Mac awake.",
        panel: { title: "Caffeine", prefix: "caffeine ", items: [
            { type: "toggle", id: "toggle", label: "Keep Awake", get: caffeine.isOn, set: (on) => { on ? caffeine.start() : caffeine.stop() } },
            { type: "action", id: "hour", label: "Keep Awake for an Hour", run: () => { caffeine.start(60) } },
        ] },
        dispose: () => caffeine.onChange(() => {}),
    }
}
```

What changes on the way:

| In the plugin | In the Spoon |
| --- | --- |
| `cl.host.…` | `hs.…` |
| `cl.alert(text)` | Give back a value or throw an error, and let the plugin show it |
| `cl.invalidate()` | Call a function that the plugin gives, as `onChange` here |
| `cl.setting(name)` | A property, or an argument |
| `cl.exec(program, args)` | `hs.task` |

For a web request there is `hs.http`. It has no time limit, so for a server at home use `curl` through `hs.task`.

A Spoon needs a `spoon.json` too: see [Hammerspoon's guide](https://github.com/Hammerspoon/Spoons2Template). [WiiM](https://github.com/saemeon/Spoons2#wiim), [Timers](https://github.com/saemeon/Spoons2#timers) and [MediaStack](https://github.com/saemeon/Spoons2#mediastack) are larger examples of the same form.

### A page for your Spoon

The website lists the [Spoons](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons) that [awesome-hs2](https://github.com/hugoh/awesome-hs2) has accepted and that add something to the launcher: an action in `bindings`, or a plugin. A Spoon that exports `commandLayer` gets a page of its own. To fill it, write a comment at the top of its `commandlayer.js`, in [the same form as in a plugin](#describe-it-in-the-file):

```js
/**
 * ## Before you start
 *
 * - Allow Notifications, to see when it ends.
 *
 * ## How to use it
 *
 * `caffeine ` opens the switch. Press Return to keep the Mac awake.
 */
```

- The page has this text, then the actions, commands, lists and settings of the Spoon.
- The website reads your files and does not run them. So it shows only what is written out: a `title: "Keep Awake"`, but not a title that a function makes. It finds the file by the `require` in your `init.js`.
- HTML is shown as text. A picture has to be in the folder of your Spoon, and a link has to start with `https://`.
- The website is built once a week, so a change takes some days to show.

## With a coding agent

There is a short overview for a coding agent, which says what each page is for: <https://saemeon.github.io/CommandLayer.spoon2/llms.txt>. The agent then reads only the page that it needs. Start Claude Code in the folder of your configuration and ask, for example:

```text
Read https://saemeon.github.io/CommandLayer.spoon2/llms.txt and write a plugin that lists my notes.
```

Your own plugins need no clone. To change Command Layer itself, clone the repository, give `path` instead of `source` in `init.js`, and let the agent work in the clone. It finds the rules in `CLAUDE.md` and `AGENTS.md`, and the tests run without Hammerspoon. See [`CONTRIBUTING.md`](../CONTRIBUTING.md).

An agent can also run the commands of the launcher: see [From the command line and with an agent](events.md#from-the-command-line-and-with-an-agent).

## More

The fields are described in the [plugin reference](plugin-reference.md). The plugins in [`CommandLayer.spoon2/plugins`](../CommandLayer.spoon2/plugins) are further examples.
