# Contributing

Bug reports and pull requests are welcome, above all new plugins: a plugin connects the launcher to a tool that already exists. [Write a plugin](plugin.md) shows how. For a larger change, open an issue first.

## Setup

You need [Node.js](https://nodejs.org) 22 or later. Hammerspoon 2 is not needed for the tests.

```sh
npm install
npm run lint        # spoon.json and the JavaScript
npm test            # the kernel and the plugins against a fake host
npm run test:app    # a few checks with the real Mac, in the running Hammerspoon 2
npm run test:keys   # those on keys with your real keyboard, after a dialog has asked you
npm run typecheck   # the Spoon against Hammerspoon 2's API
npm run build       # the Spoon's init.d.ts
npm run versions    # notes the version of each plugin, and refuses changed code without a new one
npm run docs        # the website in _site/, with a page for each plugin and Spoon
npm run pictures    # the pictures of the themes and the grid in the README, drawn in the running Hammerspoon 2
```

The tests load the Spoons of [Spoons2](https://github.com/saemeon/Spoons2) into the launcher when they find a clone of it beside this one, or in the folder that `SPOONS2` names. Without one, they skip that part, and the website you build has no pages of the Spoons and no pictures of the examples.

`npm run test:app` starts a launcher inside Hammerspoon 2 that has no window: the programs and files are real, the screen is not. It leaves your own launcher, your files and the keyboard alone. The command line tool `hs2` starts the checks, but it [gives programs much control](../automate/command-line.md#the-full-way). Without `hs2` you get a line to paste into the console of Hammerspoon 2, which starts them too.

`npm run pictures` needs Hammerspoon 2 for the icons of the Mac, and a clone of Spoons2 for RichChooser. It opens nothing. Run it when a test says that a picture of the README no longer shows what the launcher does, and after a change to the look.

To run a clone in Hammerspoon 2, give its folder as `path` in place of `source`:

```js
hs.spoons.use("CommandLayer", { path: "~/CommandLayer.spoon2/CommandLayer.spoon2", hotkeys: "default", start: true })
```

## Rules

- `core/` never uses `hs`. Everything that does is in `host/`.
- The kernel names no plugin, picker or kind of item.
- `core/kernel.js` has a limit for its length, which a test checks. What needs only a few values of the kernel goes into a file of its own in `core/`, as `view.js` and `running.js` do, and gets them as arguments.
- A plugin contributes through its declaration only, and everything it does is a command run by id.
- If a tool already does the job, the plugin calls it.
- A mistake in a user's file is shown to them, not only logged.
- Before you write a small helper in a plugin, look in `lib/`: `paths.js` has the parts of a path, `failed.js` the lines of an error, `fill.js` quotes for the shell and for AppleScript, `freepath.js` finds a free file name, `tempfolder.js` makes a temporary folder, and `wait.js` waits.
- A plugin comes with a test in `tests/`. A bug fix comes with a test that fails without it.
- The documentation changes in the same commit as the code:
  - what belongs to one plugin: the comment at the top of its file, [in this form](plugin.md#describe-it-in-the-file). The website makes its page from it
  - a change to what the [plugin reference](reference.md) says is a `decision` in [`devdocs/log.md`](../../devdocs/log.md)
  - everything else: [the page of its topic](#the-documentation)
  - a plugin's description, prefixes and settings: its declaration
- After a change to the Spoon, raise `version` in `spoon.json` and commit the files that `npm run build` and `npm run versions` change.

## The documentation

The [style guide](style.md) says how we write. Each page has one topic and covers it, so it can be read alone and rewritten alone. A reader can do what the title promises without opening another page: repeat the few lines they need for that, and link to the rest. Explain the details in one place only. Where code is repeated, a test compares the copies. What belongs to one plugin is in its file, and what belongs to one Spoon in the Spoon.

| Page | What belongs there |
|---|---|
| [`README.md`](../../README.md) | what the launcher is, for someone who sees it for the first time, and the shortest way to install it |
| [`start/install.md`](../start/install.md) | how to install the launcher, the permissions of macOS, and missing programs |
| [`start/coming-from.md`](../start/coming-from.md) | for each feature of Raycast, Alfred, Spotlight and VS Code what to use here and what is missing, with the date of the comparison, and what "Like" in a new profile changes |
| [`start/problems.md`](../start/problems.md) | what to check when something does not work, by what you see. At most eight, and a new one only after someone had the problem |
| [`use/search.md`](../use/search.md) | how typing, lists and the keys of the open launcher behave |
| [`use/actions.md`](../use/actions.md) | what can be done with rows and texts |
| [`use/recipes.md`](../use/recipes.md) | entries to copy, by goal. At most twelve: the goal, the whole entry, what happens. `tests/recipes.test.js` loads each |
| [`use/how-it-works.md`](../use/how-it-works.md) | the words, the parts of the core and its rules |
| [`extensions/spoons.md`](../extensions/spoons.md) | how to switch on a plugin and load a Spoon, and the apps that plugins use |
| [`configure/settings.md`](../configure/settings.md) | the settings window, the files and where they are |
| [`configure/keys.md`](../configure/keys.md) | `keybindings.json` and `when` |
| [`configure/lists.md`](../configure/lists.md) | the setting `pickers` |
| [`configure/search.md`](../configure/search.md) | the settings for matching and order, aliases, favorites and fallbacks |
| [`configure/look.md`](../configure/look.md) | the settings for place and look |
| [`configure/entries.md`](../configure/entries.md) | which plugin takes which entries, placeholders, and `requires` with context keys of your own |
| [`automate/events.md`](../automate/events.md) | addresses of commands, events and widgets |
| [`automate/command-line.md`](../automate/command-line.md) | scripts and agents that run commands |
| [`automate/agents.md`](../automate/agents.md) | what an agent has to know to change the files of a user or to write a plugin, in short, with links. `llms.txt` begins with it |
| [`write/plugin.md`](plugin.md) | how a plugin is written, step by step |
| [`write/more.md`](more.md) | what a plugin can also do, one chapter for each |
| [`write/spoon.md`](spoon.md) | how a Spoon joins the launcher |
| [`write/contributing.md`](contributing.md) | how to change the launcher itself, its tests, the pages of shipped plugins, and this table |
| [`write/style.md`](style.md) | how the documentation is written and reviewed: kinds of pages, language, form and words |
| [`write/reference.md`](reference.md) | the contract between the kernel and its plugins: every field |

- The home page of the website has the chapters of the README, each up to its first heading of the third level. `tools/generate-home.js` puts extensions, recipes and the latest changes between them. So what only GitHub should show goes under such a heading.
- The launcher to try on the home page is the real core with the plugins that `tools/demo/bundle.js` names, in one script. Its Mac is made up, in `tools/demo/mac.js`. If a plugin calls something new of `cl.host`, `tests/demo.test.js` can fail: add it there.
- A new page needs an entry in `GROUPS` in `tools/generate-site.js`, which makes the sidebar, and a line here. The tests check both, and every link. One that only contributors need, such as the style guide, is in `UNLISTED` and has a link here.
- A page or a chapter that gets another name: add the old page to `MOVED` there, so that links from elsewhere still lead to it. Keep the headings where you can, as links name them.
- The pages of the plugins and Spoons, those of the group Reference, What's new and `index.json` are made from the code. Change them there. What's new has the lines under `## Changelog` of the plugins, and the releases.

## The page of a shipped plugin

[The page of a plugin](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) is made from [the comment at the top of its file](plugin.md#describe-it-in-the-file) when the website is built. Write links as on a page in `docs/plugins/`, a folder that only the website has, such as `windows.md` or `../configure/keys.md`, and a line of the changelog has the form `- 0.2.0 (2027-01-31): What is new.`. `npm run versions` refuses changed code without a new version. If no user notices the change, write `No change for you: shared code.`. A line that begins with `No change for you` is not on the page What's new.

### An example that is drawn

A code block `launcher` has what a user does, one step in each line. On the website it is a moving picture of the launcher, and elsewhere the steps can be read:

````
```launcher
# A sum is worked out while you type it
type 84 * 1.19 + 12
```
````

![84 * 1.19 + 12 is typed, and the result is a row](https://saemeon.github.io/CommandLayer.spoon2/example-calculator-1.svg)

- The line with `#` says what the picture shows.
- `type <text>` types letter by letter. `press <key>` takes `return`, `down`, `up`, `escape` or a key of the launcher such as `cmd+k`. The picture shows the key below the launcher.
- `result <picture>` can be the last step. The launcher has to be closed by then, and the picture shows what is on the screen now: `result pictures/effects/confetti.jpg`, as on the page of [ScreenEffects](https://saemeon.github.io/CommandLayer.spoon2/spoon-ScreenEffects.html). The picture is a JPEG, PNG or WebP file. Its path starts in the folder of the Spoon, and for a plugin in the folder of this repository. Leave everything private out of it.
- The real launcher plays it, without a Mac. So an example that no longer works is a failing test, and no picture is stored.
- The website keeps the picture as `example-<plugin>-<number>.svg`. So another page, also on GitHub, can show it like any picture.
- What the plugin reads from the Mac is made up, in `tools/examples/<plugin>.js`. [The one of Git](../../tools/examples/git.js) shows how.
- A Spoon of [Spoons2](https://github.com/saemeon/Spoons2) has its examples in the comment of its `commandlayer.js`. Its own commands are in the list, and the example runs none of them.

## Tests

This test opens the launcher, types, picks a row and reads the alert. Save it as `tests/myplugin.test.js`, beside a plugin `myplugin` that counts lines with `wc`:

```js
const { it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

it("says how many lines there are", async () => {
    const { kernel, host, problems } = setup([plugin("workbench"), plugin("myplugin")])
    assert.deepEqual(problems, [])
    host.answers = () => ({ stdout: "  3 /tmp/a\n" })
    kernel.enter()
    await tick()
    await host.type("count")
    await host.pick("Count Lines")
    await tick()
    assert.deepEqual(host.alerts, ["3 lines"])
})
```

- `setup(plugins, { services, settings })` loads the plugins with a fake host.
- `host.answers = (command, args) => ({ stdout })` answers `cl.exec`, and `host.execs` has the calls.
- What the user does: `kernel.enter({ query })`, `await tick()`, `await host.type(text)`, `await host.pick(label)`, `host.highlight(label)`, `kernel.press("cmd+k")`, `await host.escape()`. In a question, `host.escape()` goes back one level, and `kernel.enter()` after it does not start afresh.
- What is on the screen: `host.labels()` and `host.view`.
- Expected values come from hand calculation or a known output, never from the code under test. See each new test fail once on broken code.

### A plugin of your own

A plugin that is not in this repository needs the clone for its test, and not Hammerspoon. `plugin("…")` finds only the shipped ones, so load your file with `require`:

```js
const { kernel, host, problems } = setup([plugin("workbench"), require("/Users/me/.config/Hammerspoon2/commandlayer/plugins/journal.js")])
```

Save the test in the folder `tests/` of the clone, and run it alone: `node --test tests/journal.test.js`.

### Checks on the real Mac

What only the real Mac can show is a check in `tests/app/checks.js`, run by `npm run test:app`: a
launcher inside Hammerspoon 2 on the real host, with the same user in front of it (`tests/person.js`)
and no window. `launch(["workbench", "<name>"], { settings, runs })` loads only the plugins that are
named, so nothing watches the Mac twice. A command runs only if `runs` names it; another that is
picked is noted in `host.picked`, and so is what leaves the launcher, such as `system.copy` or `editor.open`,
while its plugin is not loaded. A check gets no secrets. It may change only the files in the folder `files`, made by
`run.js`. `needs(what, isThere)` skips a check where a program or a permission is missing. Titles of the user's own
items stay out of its messages. Sources do run, so a check names only plugins whose lists read. `row(label)` and
`until(what, read)` wait for an answer; there are no fixed pauses.

`launch` also gives hands: `await open(request)`, `await type(text)`, `await press("cmd+k")` and `field()`, the text in
the field. They press no real key; `tests/app/keys.js` has the checks that are about keys. `editor` stands for the app in
front: `editor.write(text, [from, to])` selects a part of a text, `system.paste` replaces it, and `editor.read()` gives the
result. With the plugin `voice` loaded, `host.say("open Safari")` is what the Spoon VoiceInput would have heard, and
`host.listening` has the options it was given, or null while nothing listens. `files` in the options of `launch` writes
files of the user, such as a snippet, and `await load()` reads the settings again after a check has changed them.

### Checks with real keys

`npm run test:keys` runs the checks of `tests/app/keys.js` with real keys in the real window, and those of
`tests/app/realkeys.js`, which need it. So a check in `keys.js` has to work with both, and awaits `editor.write`. It takes
the keyboard for a minute or two, moves the window of its file, and a dialog on the Mac asks for that each time. `npm run test:keys -- "zellij,vpn"` runs only the checks with one of these words in their names. Nothing skips the dialog, and no answer means no. An agent never answers it: only the user at the Mac does. A file of the checks in TextEdit stays in front; the
run stops when another app or document comes there, at `ctrl+alt+escape`, and at ctrl+c in the terminal.

## Where things are

- [`docs/write/reference.md`](reference.md): the contract between the kernel and its plugins. [`devdocs/design.md`](../../devdocs/design.md): how it is built, and why.
- [`devdocs/log.md`](../../devdocs/log.md): decisions and findings.
- [`ROADMAP.md`](../../ROADMAP.md): open work.
- [`AGENTS.md`](../../AGENTS.md) and [`CLAUDE.md`](../../CLAUDE.md): instructions for coding agents such as Claude Code, which reads them by itself in a clone.

The repository is based on [Spoons2Template](https://github.com/Hammerspoon/Spoons2Template), whose tooling checks the Spoon.
