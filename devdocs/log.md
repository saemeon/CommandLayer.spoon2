# Log

Decisions, done items and findings, newest last. Format:
`## [YYYY-MM-DD] decision|done|finding|revisit | title`.
The Lua launcher's log is in `CommandLayer.spoon`, `devdocs/log.md`; its decisions hold here
unless an entry below revisits them.

## [2027-01-02] decision | An example in a plugin's comment is drawn as an SVG

- A code block `launcher` has the steps. `tools/lib/examples.js` plays them with the kernel on the host of the tests, and `svg()` of RichChooser 0.25 writes the views. The owner asked for a helper in RichChooser in place of a Spoon.
- The steps are in the comment, so that the plugin stays one file and GitHub shows something readable. The made-up data is code, so it is in `tools/examples/`.
- The icons are VS Code's codicons (`tools/icons.json`, CC BY 4.0), since SF Symbols may not be given on and need a Mac. Only symbols that have a codicon in the plugin Icons are there.
- It starts at the first letter typed: before that the list has what the host of the tests happens to have.
- The website needs the repository Spoons2. Without it the steps stay as text, and the build says so.
- The pictures show what a plugin does and need not be perfect and the code for them should stay small (owner). So an app is a tile with a letter, a list is cut to about five rows, and the key that is pressed stands below the panel.

## [2027-01-02] decision | The lists have a page for everyone, docs/lists.md (owner)

The tables Prefixes and Lists of `docs/reference.md` are one table there, with the name for `settings.json` in the last column: read first, those names looked like old prefixes. `docs/reference.md` keeps the settings of the launcher.

## [2027-01-02] decision | Any section in a plugin's comment, three with a place of their own (0.160.0)

- A plugin's comment can have any `## ` section; the page shows it in its order. `## Before you start`, `## Changelog` (was `## Changes`) and `## For keys and plugins of your own` are supported: the first two are in the settings window too (owner).
- The settings window reads the file only when the page of a plugin is open, so loading the plugins costs nothing more. It works for a person's own plugin. A plugin given by a Spoon or `init.js` has no file of its own, so no text.

## [2027-01-02] decision | A plugin is one file with its text, version and changes (0.159.0)

- The text of a page is the comment at the top of the plugin's file, in Markdown, with the parts use, `## Changes` and `## For keys and plugins of your own`. Before, it was on the page itself, so a plugin was in two places. Who wants a folder writes a Spoon (owner: "this already calls for a spoon").
- Each shipped plugin has a `version` of its own, all from 0.1.0, and a line for each change. `npm run reference` keeps a sum of the code without its comments in `tools/plugin-versions.json` and refuses changed code without a new version. It compares with the last commit, so one version is enough for all edits up to a commit. A change in `lib/` does not count.
- The cards and pages show the version and the day of the last change, the settings window the version and the author. The first days are from git, without the three commits that touched more than 40 plugins at once.
- Shipped plugins name no author (owner).
- The texts of the ten Spoons are still on their pages: what they say is about the Spoon in the launcher.

## [2027-01-02] done | A page for each plugin (0.158.0)

- `docs/plugins/<name>.md` for the 111 shipped plugins and `docs/spoons/<name>.md` for ten Spoons. `tools/generate-pages.js` makes them, and keeps what is between two marks: how to use a plugin, and at the end what it gives to keys and other plugins.
- The longer text and the examples are this part of the page and not fields of the plugin, which the plan had: a text of several paragraphs with tables is easier to write in Markdown, and the launcher does not need it.
- New fields: `categories`, `permissions`, `privacy`, `author`, `version`, and a `description` for a command. Only a command whose title does not say enough has one.
- What the Spoons say about themselves is kept in `tools/spoons.json`, written by `npm run reference` when Spoons2 is beside this repository. So the website is built without it, and a new version there breaks no test here.
- The website has an overview with a card for each plugin and Spoon, after Raycast's store: what it does, version, number of commands, what it needs, with a search and the categories as buttons. Not taken: downloads and Install, and the author, unless it is someone else (owner, 2027-01-02: "too much promotion").
- No sorting of plugins into "gives access" and "about a topic" (owner: "Without the split").
- The texts about one plugin left `docs/using.md` and `docs/configuration.md`. The contract left `devdocs/design.md` for `docs/plugin-reference.md`, and `docs/plugins.md` is `docs/writing-plugins.md`.
- The examples in the documents outside the two guides are now loaded by the tests too.

## [2026-12-28] decision | A new kernel for Hammerspoon 2, not a port
Hammerspoon 2 is JavaScript on JavaScriptCore and loads no Lua. The Lua launcher had about
8,000 lines of kernel; 1,845 of them were settings, schema, JSONC writing and profiles, and
about 1,400 tracked the picker stack and argument prompts across callbacks. Promises and
`async` remove the second group. The contract is in `design.md`.

## [2026-12-28] decision | VS Code's vocabulary stays
The Lua launcher's aim was to be close to VS Code's command palette. So `when` clauses as
strings, `settings.json` and `keybindings.json` stay. Dropped: profiles (one was in use),
writing the files back with comments kept, and the settings and keybindings pickers. The
files are edited in an editor with a generated schema.

## [2026-12-28] revisit | `=~` takes a JavaScript regular expression
The Lua launcher fixed `=~` to Lua patterns because a regex engine was code to maintain.
In JavaScript the engine is the language's own, and it is what VS Code uses.

## [2026-12-28] revisit | Matching runs inside the launcher
The Lua launcher piped rows through `fzf --filter`, which made every keystroke asynchronous.
v2 vendors the `fzf` npm package (0.5.2, BSD-3-Clause, one 16 KB file). Measured in macOS's
`jsc` tool, not in Hammerspoon 2, on 2,806 rows of long paths: 1 to 7 ms for one word, 6 to
10 ms for several words, up to 150 ms with the JIT off. `fzf` as a process took 4 to 6 ms.
The top result matched `fzf` 0.77 on three queries; the order below it differed in ties.

## [2026-12-28] decision | Views are called pickers
The rename left open on 2026-09-15. A picker is data, accepted from a plugin and from
`settings.json`.

## [2026-12-28] decision | Plain JavaScript with type comments
No build step for a plugin. The template's type check runs on JSDoc.

## [2026-12-28] decision | Repository and layout
`saemeon/CommandLayer.spoon2`, public, made from `Hammerspoon/Spoons2Template` 1.0.0, with
the Spoon in `CommandLayer.spoon2/` inside it. Tests, tools and `devdocs/` are then not
installed on a user's machine, and the template's tooling works unchanged; it finds only
`*.spoon2` folders inside a repository. Installed Spoons are looked up as `Spoons/<name>`
without the ending, so a plain clone into `Spoons/` does not load; `hs.spoons.use()` with
`source` or `path` is the way in.

## [2026-12-28] decision | Settings set on GitHub
Workflow permission read and write, Pages built from Actions, topic `hammerspoon2-spoon`.

## [2026-12-28] decision | Nothing carried over from the Lua launcher's files
v2 starts with shipped defaults and an empty pick history.

## [2026-12-28] decision | What is built where
The kernel, the host, the panel helper and the daily set (apps, files, projects, git,
windows, system, app menus, browser) are built in the coordinating session. Every other
plugin of the Lua launcher stays in scope and is a ROADMAP item for a worker session.

## [2026-12-28] finding | What Hammerspoon 2.0.1's chooser can and cannot do
Read in the source at tag 2.0.1. A row is one text in one colour and weight, so matched
letters cannot be highlighted. The panel does not activate Hammerspoon. Return with any
modifier selects, and the callback can read the modifiers. The chooser handles `tab`,
`cmd+1` to `cmd+9` and escape itself. `getMenuItems()` is synchronous and returns title and
enabled only, without shortcuts. Not tested in the app: whether a hotkey wins over the
chooser's own keys, speed with 1,500 rows, whether the JIT is on.

## [2026-12-28] finding | Spoons export their actions
A Spoon that follows the guide exports `bindings`: named actions with a message and a
function, left on the loaded object. One plugin can offer them all as commands.

## [2026-12-28] finding | Hammerspoon 2 was already running with the default config
`~/.config/Hammerspoon2/` existed (default `init.js`, `bundle.js`, `package.json`, dated
2026-12-26) and the app was running. The command line tool `hs2` is installed at
`/opt/homebrew/bin/hs2`.

## [2026-12-28] done | Kernel
`core/` holds `when.js`, `jsonc.js`, `settings.js`, `match.js`, `frecency.js` and `kernel.js`
(1,718 lines with comments), with no `hs` access. `npm test` runs 87 kernel tests in `tests/`
against `tests/fakehost.js` (144 with the template's own): 0 fail. Each assertion was seen
failing: a script broke the code in 55 places, one at a time, and the tests failed for 54; the
one survivor (`<` swapped for `>`) got an assertion and then failed too. `npm run lint`,
`npm run typecheck` and `npm run build:check` pass. fzf 0.5.2 is vendored in `lib/` with its
licence; the only change is a first line `// @ts-nocheck`.

## [2026-12-28] decision | What the kernel fixed that the design left open
- A row is an item with presentation: `label`, `description`, `icon`, `keywords`, `kind`, `id`,
  and `command` with `args`, or `picker`. A picked row is offered to the first argument of its
  command that takes its kind, so an app row needs no `args`.
- An argument is asked from `pick` (source or picker names), else from every source whose
  `kinds` it takes, else from `options`, else as typed text (`text: true`). `current` names a
  context key; it answers when the command runs by id, and with `preferCurrent` also when
  picked.
- `after` is `"close"` (default; the launcher closes before `run`), `"stay"` or `"back"`.
- A source joins a picker by `pickers: [name]`; a picker may also list `sources`.
- Prefixes are a mode of the entry level, not a level of their own: escape in `>` closes.
- The picker's controls are commands: `quickOpen` (`args.picker`, `args.query`),
  `quickOpen.back`, `quickOpen.hide`, `quickOpen.showActions`. The palette is the kernel's
  source `commands`.
- `quickOpen.defaultPicker` is set by a plugin's `configurationDefaults`, VS Code's field, so
  the kernel names no picker.
- The host contract is the `Host` typedef in `core/kernel.js`: a presenter that shows exactly
  the rows it is given, `now`, `alert`, `log`, `exec`, `saveState`, `onOpenChange`. Plugins
  reach host services through `cl.host`.
- No `rank` per row, no aliases, no "Recently used" marker, no step counter in prompts. Each
  is small to add when missed.

## [2026-12-28] finding | The template's build freezes the types of required files
`npm run build` follows `require()` from `init.js` and writes a `.d.ts` beside every file it
reaches; `build:check` then wants them committed. On the next run TypeScript reads each
`.d.ts` in place of its `.js`, so the declarations never change again and `npm run typecheck`
checks `init.js` against stale types. `init.js` therefore loads `core/` and `host/` through
`const requireFile = require`, which the build does not follow. Only `init.d.ts` is built. Each file
is still type-checked on its own JSDoc.

## [2026-12-28] finding | Spike in Hammerspoon 2.0.1: the six unknowns, measured
Run inside the app through `hs2`, after the owner granted Accessibility. One run, an Apple
Silicon Mac; times in milliseconds from `hs.timer.absoluteTime()`.
- **Chooser with 1,500 rows.** `show()` took 73. A typed key reached `onQueryChange` 38 after
  it was posted. `refreshChoices()` with a choices function took 0.3 (25 rows), 1.9 to 2.5
  (482 rows) and 6.4 (1,500 rows). The next timer turn came 20 to 26 later, which is the
  drawing. So a keystroke is on screen in about 30 plus the kernel's own time.
- **fzf port, 2,806 rows of long paths.** Building the finder took 3.2. One word: 5.6 to 10.7
  best of five, 8.8 to 30 on the first call. Several words: 17.9 and 23.3 best, 48 and 29
  first. No match: 0.8. The JIT is on: 20 million loop additions took 22.6. `jsc` on the
  command line measured 1 to 10 for the same queries, so the app is about twice as slow, and
  still below one frame for one word.
- **A hotkey wins over the chooser's own keys.** With `hs.hotkey.bind` on `tab`, `cmd+k`,
  `cmd+1`, `cmd+return` and `escape` while the chooser was open, each callback ran once and
  the chooser did nothing: no selection, no dismissal, the query unchanged. So every key of
  the launcher can be a keybinding, escape included.
- **Escape against another app coming to the front.** The chooser reports both as
  `onSelect(null)`. At that moment `hs.application.frontmost()` is the app that was in front
  before (escape) or the new app (focus moved). The host also binds escape itself, so a
  dismissal the chooser reports is known to be focus moving away.
- **`getMenuItems()`** blocks for 106 to 566: Mail 182 (730 items), Brave 279 (566 items),
  Terminal 283, Preview 516 (400 items), Calendar 566 (227 items). Too slow to run before the
  chooser shows; app menus must be late rows.
- **Loaded Spoons.** `Object.keys(hs.spoons)` lists exactly the loaded Spoons (the module's
  functions are not enumerable); each object carries its `bindings`. `hs.spoons.installed()`
  lists only Spoons in `Spoons/`, so one loaded by `path` is not in it.
- Also seen: `hs.appinfo.environment.PATH` is `/usr/bin:/bin:/usr/sbin:/sbin`, so the host
  adds Homebrew's folders. There is no `setTimeout`, `queueMicrotask` or `performance`;
  `AbortController` exists. Return with `cmd` held selects and `currentModifiers()` reads
  `["cmd"]`. The chooser panel does not change the frontmost app.

## [2026-12-28] done | Host and first launch, as far as a script can see
`host/` holds the chooser presenter, `exec`, the person's files and one file per service in
`host/services/`. `init.js` has `start`, `stop`, `shutdown`, `enter`, `isOpen`,
`executeCommand` and `bindings.enter`; it binds global chords always and the other chords,
with escape, only while the launcher is open. Checked in the app by a script through `hs2`:
`enter()` returned after 34 ms with the launcher open, ten typed letters ("calculator") and
return closed it, and `hs.application.frontmost()` was Calculator. Not checked by a person
yet: how it looks, and `cmd+space` pressed by hand.

## [2026-12-28] decision | Hammerspoon 2 holds cmd+space; the Lua launcher is off
In `~/.hammerspoon/init.lua` the lines `hs.loadSpoon("CommandLayer")`, `bindHotkeys`,
`addExtension` and `start` are commented out, and Hammerspoon 1 was reloaded. The
`require("media_control")` line stays. `~/.config/Hammerspoon2/init.js` loads the Spoon from
this repository with `hotkeys: { enter: [["cmd"], "space"] }`. Known effect: the remote's keys
that opened Lua pickers (`media_control.lua` line 1124, `browser_remote.lua` line 122) call
`spoon.CommandLayer`, which is now nil, and fail when pressed until those scripts are ported.

## [2026-12-28] done | Daily set, as far as tests and scripts can see
Plugins `editor`, `terminal`, `system`, `files`, `projects`, `git`, `windows`, `appmenus`,
`browser` and `keepawake`, the helper `lib/panel.js`, and host services `windows`, `menus`
and three more calls in `system` (`env`, `keyStroke`, `lockScreen`). `npm test`: 276 pass.
Each plugin's tests were run against broken copies of its code (163 mutations in all); every
one is now caught except one in `projects.js` that the kernel's own de-duplication hides.
In the app, through `hs2`: every plugin and service file loads in JavaScriptCore, the running
launcher wrote all their settings to `settings.schema.json`, `keepawake.for` started one
`caffeinate` and `keepawake.toggle` ended it, and Finder's real menu bar gave 53 rows.
Not checked: anything on screen, and the AppleScripts against the real apps (they compile).

## [2026-12-28] finding | What the daily set measured in the app
- `hs.window.orderedWindows()` with 14 windows: 282 ms on the first call, then 12 to 32 ms.
  The windows source answers at once, so an open pays this.
- `getMenuItems()` for Finder: 86 ms.
- `hs2 --no-prompt` reads one line at a time; a longer script is a file loaded with `require`.

## [2026-12-28] decision | What the daily set leaves out, and why
- Git commands that choose a branch or a stash, Open With, and grep: their question's rows
  depend on an earlier answer and take time, which the contract cannot express. A `Q!:` in
  ROADMAP.md proposes a fourth parameter to `rows`.
- Browser tabs come through AppleScript, not Chromium's session file: less code, at the price
  of macOS's Automation prompt. Session files, favicons, history, sites and Safari are items.
- Windows use Hammerspoon's own moves only. `windows.layouts` adds layouts to one command,
  Move to Layout…, because commands are declared before settings are read.
- Projects read VS Code's list and zoxide; `~/.z` and the `find` scan are not ported.
- The menu item shortcuts of the Lua launcher are gone: Hammerspoon 2 does not report them.
- `secureinput` is not ported, so a command that presses keys does not warn under Secure Input.

## [2026-12-28] finding | An invalidate did not reach the picker under a question
A command with `after: "stay"` that asked a question came back to stale rows, because
`invalidate` marked only the level on screen. The session now counts invalidates per source and
a level asks again when its count is behind. Regression test in `tests/kernel.test.js`.

## [2026-12-28] done | One roadmap item per remaining Lua extension
45 items under "Plugins for workers". They cover the 40 extensions that are not ported
(`codicons` and `icons` share one) and 7 parts the daily set left out.

## [2026-12-28] decision | Ten core gaps: what was built, shrunk or rejected
The owner approved ten gaps to weigh. The kernel grew from 1055 to 1153 lines for all of them
and the presenter seam together. One mechanism where several gaps met:
- Gaps 1 and 2 (a question's rows cannot read earlier answers; a picker opened by a row does
  not know the row): one fourth parameter, `rows(query, ctx, signal, given)`. `options` may
  also return a promise, and so may `confirm`.
- Gap 3 and the late context key: a level asks a source again when the session's count of
  invalidates, or of resolved context keys the source read, is ahead of what it saw. This
  replaces the stale flag set on the top level only.
- Gap 4: a level remembers the row it was left on and takes it up when shown again.
- Gap 5 (a running command asks midway): rejected. A helper command run through
  `cl.executeCommand` asks in the open launcher and is waited for; a test covers it.
- Gap 6: a source field `delay`, on `host.after`. Without the field nothing changes.
- Gap 7: controls `quickOpen.selectNext`, `selectPrevious` and `accept`; while the launcher is
  open an entry without `global` wins over a global one of the same key.
- Gap 8: the picker field `order: "given"`. It stays in the kernel as one line: the kernel
  does the ordering, so a plugin cannot keep an order from outside. What the rows are
  (toggles, steppers, groups) stays in `lib/panel.js`.
- Gap 9: all in `lib/panel.js` (`when`, `action`, `sub`, `each`, `refresh`, `every`); the
  kernel got nothing for it beyond gaps 2, 3, 4 and 8.
- Gap 10: a command picked with `after: "stay"` or `"back"` is not waited for. The launcher
  shows again at once and the command invalidates when it is done.
Proof: git with branch and stash choice (`tests/git.test.js`), the issues of a chosen
repository (`plugins/github.js`), and a television over made-up state in 30 lines
(`tests/fixtures/tv.js`); none needs a workaround. `npm test`: 312 pass. Broken copies run
against the tests: kernel 29, panel 17, git and github 27; all caught after added assertions.
Not checked: the app. The check of a pick that stays (does the chooser show again and keep
the row) was started through `hs2` and stopped by the owner; it may have reloaded Hammerspoon 2.

## [2026-12-28] decision | The presenter is replaceable; revisits "Not in v2"
A plugin's declaration may give `presenters`, and the setting `quickOpen.presenter` names the
one that draws the whole launcher. The host's chooser is the default and the fallback, with a
problem shown. The view carries `kind`, `id`, `section` and `positions` where the kernel has
them. No second real presenter is built, and none per picker (an idea in ROADMAP.md). A
command that wants its own window opens it from `run`, which runs after the launcher closed.

## [2026-12-28] finding | Review of the contract against every Lua extension and against Raycast and Alfred
Probed with `tests/fakehost.js`; each line says where the answer belongs.
Core, changes what existing fields do, so before the contract is frozen:
- A picked row whose command is one of the picker's controls (`quickOpen` with a picker,
  `quickOpen.hide`, `quickOpen.back`) does nothing; they work from a key only. `help` and
  `context` need rows that switch picker. About 6 lines.
- A picked row with no `command` and no `picker` does nothing. Opening its actions is the
  natural default (`context`, any item row). About 4 lines.
- A field the kernel does not know in a declaration is ignored without a word (seen: a key
  `surprise` gave no problem). A worker's typo, such as `orders`, would be silent. About 10 lines.
Core, additive, so they can wait for the plugin that needs them:
- `cl.getContextKeys()` for `developer`, `cl.getConfiguration()` for `settings`: read-only.
- A way to hear each command run with its arguments, for `rerun`.
- A small store per plugin kept across reloads (`rerun`, a clipboard history, usage of links).
Helper, not core:
- `core/jsonc.js` moved to `lib/`, so `tasks` and browser sites can read a person's file.
Plugin, no change:
- Rows from settings or files (`quicklinks`, `tasks`, Raycast deeplinks, window layouts,
  sites): one command with `args` on each row, and a keybinding names the command with its
  `args`. `cl.setting` gives nothing while a plugin loads, so a link cannot be a command of
  its own with a typed prefix; a link with `${query}` asks for the text instead.
- Live lists (`processes`): a source that invalidates itself on `cl.host.after`.
- Alfred's script filters (a script prints rows), file actions, a calculator, system
  commands, fallback searches, a hotkey for one item: sources, commands and keybindings as built.
Presenter, later: a detail pane, matched letters, tags beside a row, a grid. The view gets a
field when a presenter draws it.
Not in scope: an extension store, picking several rows at once, forms beyond the questions,
text expansion while typing (a Spoon of its own).
Two ways to give a question its rows remain, `options` and `pick`; `options` for a few
choices worked out on the spot, `pick` for a source. No concept was found doing two jobs.

## [2026-12-28] decision | Three fixes from the review, built before the freeze
The owner said to build them. A picked row whose command is one of the picker's controls runs
it as a key would. A picked row with no command and no picker opens its actions when a command
takes its kind. A field the kernel does not know is a problem; its first catch was
`{ name, ...parts }` in a panel test, which carried `changed` into the declaration.
`npm test`: 315 pass; 9 broken copies, all caught.

## [2026-12-28] finding | A pick that stays, checked in the app
Through `hs2`, with a scratch `hs.chooser` that does what `host/presenter.js` does: after
`select(2)` the chooser was hidden inside `onSelect`; `show()` there brought it back, and
`selectedRow = 2` held (read at once and 0.4 s later); a later `selectedRow = 3` held too. So a
command that stays comes back on its row, and `quickOpen.selectNext` can move the highlight.
The running launcher wrote the new settings to its schema after a reload. Opened by script
with Brave in front, it was closed again within 0.6 s the first time and stayed open the second
time; the cause was not seen (macOS's Automation prompt for Brave is the likely one).
Not checked: the same by hand in the launcher itself.

## [2026-12-28] done | Enabling plugins: shell, applescript, spoons
`shell.run` and `applescript.run` take a command as data; the settings `shell.commands` and
`applescript.scripts` make a person's own commands rows, and a wrong entry is a problem shown
once. `lib/fill.js` fills `${key}` from the context, quoted for the shell or as an AppleScript
string. `plugins/spoons.js` offers the `bindings` of every loaded Spoon and calls a method by
name (`spoons.call`, the Lua `spoon.call`); the Lua rows for every Hammerspoon hotkey are not
ported. One addition to `cl`: `contextValue(ctx, key)`, because a `run` could not wait for a
context key whose getter takes time. `npm test`: 333 pass; 38 broken copies, all caught after
one added assertion. In the app through `hs2`: `shell.run` with a list printed `from shell`,
with a text printed the app in front, `applescript.run` returned it too, `spoons.call` reached
this Spoon, and the list held this Spoon alone (no other Spoon is loaded).

## [2026-12-28] decision | Icons: descriptors on rows, no codicons, none on commands
A row's `icon` is a descriptor the host draws: `{ app }`, `{ file }`, `{ fileType }`,
`{ symbol }` or `{ path }`. VS Code's `$(name)` codicons (about 100 uses in the Lua launcher,
most on commands) are dropped: v2 commands carry no icon, the codicon font is not shipped, and
no table maps codicon names to SF Symbols. The three helpers of `icons.lua` are descriptors
now. Seen in the app: `HSImage.fromSymbol` gives an image for `gearshape`, `terminal` and
`arrow.triangle.branch` and none for a name that does not exist. Revisit if rows of commands
look bare on screen; an optional `icon` on a command would be additive.

## [2026-12-28] decision | Contract 1 is frozen
The Reference section of `devdocs/design.md` is contract 1, at the git tag `contract-1`.
Workers write against it and change no existing file in `core/`, `host/` or `lib/`. Still open and
additive, to build with the plugin that needs each: `cl.getContextKeys`,
`cl.getConfiguration`, hearing each command run, a store per plugin, `core/jsonc.js` in `lib/`.

## [2026-12-28] decision | Commands carry icons, as SF Symbols; revisits the icons decision
The owner wanted icons on commands now, and SF Symbols over codicons because nothing has to be
shipped. A command has an optional `icon`, the same descriptor a row has, drawn on its row in
the palette, in the actions and as a text command. The 78 shipped commands with a title name
SF Symbols; the four commands of the keepawake panel have none (they are panel rows, not in
the palette). Checked in the app: `HSImage.fromSymbol` gives an image for every name used.
Not seen: how they look in the launcher. The contract is now `contract-2`.

## [2026-12-28] finding | Hammerspoon 2 can draw one glyph of a font as an image
Tested through `hs2`: a canvas that is never shown, with one `text` element (`textFont:
"codicon"`, the text U+EA68), gives an image through `imageFromCanvas()`; saved as a PNG it
shows the git-branch codicon. About 5 ms for each image. The font is found because
`codicon.ttf` is in `~/Library/Fonts` on this Mac. With a font name that does not exist an
image comes back all the same, showing a boxed question mark, so a missing font has to be
checked before drawing. `types/hammerspoon.d.ts` has no call that loads a font from a file, so
the copy inside VS Code's app cannot be used where it lies. Not tested: the image as a row's
icon in the chooser.

## [2026-12-28] decision | Icon themes: SF Symbols are the vocabulary, a plugin maps them
The owner's design: the icon is part of what the launcher draws, so the seam belongs in the
core, and Apple's names are the single source of truth. A plugin gives `iconThemes`, each a
function from an icon to another icon; the setting `quickOpen.iconTheme` picks one. The kernel
applies it when it builds the view and carries the replaced icon as `fallback`; the host
draws the fallback when it cannot draw the theme's icon. The host got one icon kind,
`{ font, glyph }`, drawn through a canvas, and tells a font that is not installed by
measuring: such a font measures like the system font. `plugins/codicons.js` maps 54 SF Symbol
names to codicons by their place in `codicon.ttf` (read from VS Code's own `codicon.css`);
the font is not shipped. Kernel: about 20 lines. `npm test`: 341 pass; 12 broken copies, all
caught after two added tests.
In the app through `hs2`: all 54 glyphs draw (70 ms together), a missing font and an unknown
kind give the fallback's image, and a chooser took the glyph images as row images.
Limits: a glyph image has one grey, it does not follow light and dark as SF Symbols do; the
window layouts for thirds and corners have no codicon and keep their SF Symbol.
Not seen: the theme switched on in the launcher. The contract is now `contract-3`.

## [2026-12-28] done | First batch of satellites: lazygit and brew
Two Opus worker sessions, each in its own worktree, wrote `plugins/lazygit.js` (25 lines, 7
tests) and `plugins/brew.js` (34 lines, 16 tests) against contract 3. Neither needed a change
to the kernel. The coordinator read both, reran the tests in each worktree (348 and 357 pass)
and merged the branches into `main`.
What the batch showed, and what was done about it:
- A fresh worktree has no `types/hammerspoon.d.ts`, so two tooling tests are skipped until
  `npm run typecheck` downloads it. The worker instructions now say to run it first.
- The instructions did not say whether to keep the Lua original's alerts. They now say to.
- `devdocs/design.md` did not define a text command in one place, left the font glyph out of
  the Row table, and did not say that an argument given by id is not checked against `kind`
  or that `terminal.run` takes the home folder without `target`. All four are written in.
- With a command's `prefix` typed, the field's placeholder was the raw title, `${query}`
  included. It is now the text argument's `placeholder`, or the title with `…`. Test first.
- Five SF Symbols that brew names had no codicon; they are in the table now.
Open: no plugin says so when its program is not installed (a question on the roadmap).
Not seen on screen: either plugin in the launcher.

## [2026-12-28] decision | terminal.run says so when the program is not installed
The owner agreed. Before it opens a window, `terminal.run` asks the login shell
(`<shell> -lc "command -v <program>"`) for the first word of a `cmd` list and alerts
"<program> is not installed" when the shell does not find it. One place for git, brew,
lazygit and every later plugin. The login shell is asked because its PATH is the one the
command gets; `cl.exec` has another. A `cmd` text is not checked: it can be anything the
shell reads. Cost: one login shell start for each run. Five broken copies, all caught.

## [2026-12-28] finding | The owner's version 1 keys load in version 2 unchanged
The owner wants the version 1 setup back. The Lua launcher's defaults while open were
`cmd+k` (actions), `cmd+o` (palette), `cmd+p` (files), `cmd+r` (recent) and `cmd+.`
(context). Version 2 shipped only `cmd+k` and `cmd+shift+p`. Now `plugins/files.js` ships
`cmd+p` and `plugins/workbench.js` ships `cmd+o`; `cmd+r` and `cmd+.` are noted on the rerun
and context items. The owner's own file, `~/.hammerspoon/commandlayer/keybindings.json` (eight
entries, all picker controls), was read by the version 2 kernel in Node with no problem, and
`hs.hotkey.create` in the app takes `tab`, `f17` and `f19`. The file is not copied yet: that
is a question on the roadmap. The version 1 `settings.json` has 15 `views` (pickers as data)
and `aliases`, which version 2 has no reader for; not looked at further.

## [2026-12-28] done | Second batch of satellites: audio, calculator, processes, quicklinks, shortcuts
Five Opus worker sessions against contract 3. No kernel change was needed and no existing
file was changed; `audio` added `host/services/audio.js`, which `host/index.js` loads by
itself. The coordinator read each plugin, reran the tests in each worktree and merged.
`npm test` on `main` after the merges: 428 pass.
What the batch showed, and what was done:
- The design page said `order: "given"` only filters typed text. The kernel orders typed
  text by match, which is the better behaviour; the page is corrected. A question does not
  take a picker's `order`: written down, not changed.
- The brief said `current` marks a row. It does not; the page now says to use `description`.
- A command that takes an item and text showed `${query}` in its title in the actions. Fixed
  in `actionRows`, test first.
- The facts about live rows were only in the kernel code. They are now one list in the
  design page, with the plugin that shows each.
Open, on the roadmap or for later: `quicklinks.links` ships no links (a question); a
question's `placeholder` cannot depend on earlier answers; a source cannot offer rows only
when nothing else matches; while a search source is pending the root can offer text
commands for a moment. Not seen on screen: any of the five. The audio service has only
listed devices in the app; no device was switched and nothing was muted.

## [2026-12-28] decision | The codicons table is wide, and a test guards it
The owner asked why codicons were added a few at a time and wanted the full list. The two
icon sets share no names, so the table is written by hand: an SF Symbol name to the codicon
that means the same. It now has 377 SF Symbol names for 235 of the font's 461 glyphs; the
rest (debugger breakpoints, language symbols, brand marks) have no SF Symbol a launcher
plugin would name. Two tests guard it: every shipped command's symbol has a codicon, but for
the four window corners that have none; and each code point is the one in VS Code's own
`codicon.css` (skipped where VS Code is not installed). In the app all 377 names exist as SF
Symbols and all 377 glyphs gave an image (0.46 s together). Not checked by eye: that each
glyph is the right picture, and that an older `codicon.ttf` has the newest glyphs.
A worker names the SF Symbol that fits and never edits the table; a symbol without a codicon
is drawn as the SF Symbol, and the first test shows the gap at the merge.

## [2026-12-28] done | The icons picker
The owner asked for a view to find an icon's name. `plugins/codicons.js` now has a picker
with the prefix `icons `: one row for each of the 377 table entries, labelled with the SF
Symbol name, described with the codicon name, found by either, drawn as the codicon whatever
the theme (the SF Symbol is the fallback). A pick copies the SF Symbol name. Six broken
copies, all caught. It also lets a person check by eye that each pair means the same.

## [2026-12-28] finding | Review of the 80 Spoons on awesome-hs2
An Opus agent cloned and read every listed Spoon, read only. The report was removed once its
points were moved; it is in Git: `git show 243bc7e:devdocs/awesome-hs2-review.md`. Checked against our code by the coordinator: the Spoons
bridge keeps only bindings with `.pressed` (Hammerspoon also takes a plain function and
`released`), and Finder is outside `apps.searchPaths`. Not checked: everything else,
above all that the launcher stays on its first screen. The review corrects two notes
here: menu shortcuts can be read through `hs.ax`, and "offers the bindings of every loaded
Spoon" was not true. Confirmed by the app's source: no styled row text in the chooser.
The findings are one Todo item on the roadmap, with two questions for the owner.

## [2026-12-28] done | Third batch merged, and four fixes
Merged from workers: `snippets` (opens Raycast's snippet search), `systemsettings` (panes read
off the machine, as the Lua original; the brief's fixed table was wrong) and `help` (the `?`
picker). Fixes, each test first:
- Kernel: a picked row that runs `quickOpen` no longer carries the text typed to find it
  (`?proc` then Processes gave `processes proc`). A key still carries it.
- Spoons bridge: a binding that is a plain function, or has only `released`, is an action,
  as in the app's own `hs.spoons.js`; what an action or method returns is waited for.
- Apps: Finder, which is in none of the search folders, is listed where it exists.
- Presenter: the chooser's frame is set from `hs.screen.main()` on each show.
`npm test`: 464 pass. Broken copies: 17, all caught but one, which showed a redundant guard
(the kernel already shows a row with the same id once); the guard is removed.
In the app: a scratch chooser moved to the frame it was given, and the launcher opened and
closed. Not seen: two screens, the three plugins, a Spoon with a function binding (only
CommandLayer is loaded).

## [2026-12-28] finding | hs_menu-gt as a presenter, hs_interactive-gt as a command source
The owner asked whether four Spoons of dmgerman/hammer2spoons could be renderers. Read from
the clone (readme and code), not run.
- `hs_menu-gt` (1658 lines) draws a menu as a grid of tiles with a letter under each, on the
  screen with the focused window; it takes keys only. It has its own presenter seam:
  `sessionOpen(menu, presenter, options)`, with `present(session, buttons)` and a session that
  takes `down(index)`, `up(index)`, `push`, `pop`. An option is `{ label, icon, fn }`, with
  icons written `symbol:<name>` and `bundle:<id>`.
- `hs_streamdeckMenus-gt` (666 lines) is a second presenter for that seam, for the Stream Deck.
- So one presenter plugin of ours that turns a view's rows into options
  (`{ label, icon, fn: () => pick(row) }`) and calls `onScreenShow` would reach the screen
  menu, and the deck through `sessionOpen`. It cannot show typed search: letters pick
  options. It fits a row's actions and panels, not the root. That needs a presenter chosen
  for one picker, which is an Idea, not built.
- The other way needs no code: an option of their menu can call
  `hs.spoons.CommandLayer.executeCommand(id, args)`.
- `hs_interactive-gt` (1556 lines) is no renderer. It is a registry of named commands whose
  arguments are asked for (`define`, `commands()`, `call`, `callInteractively`): the same
  idea as our commands with arguments. Its `commands()` would be rows through the
  `{ list, pick }` entry proposed for `spoons.methods`.
- `hs_window-gt` (2358 lines) is no renderer. It moves and resizes windows, with undo; a
  target to route to.

## [2026-12-28] decision | Reuse a Spoon only where it saves real work
The owner, by voice: reuse existing Spoons where it makes sense, but a plugin of some 30 to 40
lines is better written here than taken from another Spoon. Coordinator's reading: route when
the Spoon keeps state, draws a window or speaks a protocol (clipboard history, text
expansion, window undo, Teams); write it here when it is a few dispatches (media keys,
snippets search, lazygit). The rule is in `devdocs/design.md`, "Other Spoons".

## [2026-12-28] done | spoons.methods
The setting `spoons.methods` makes rows of methods of Spoons that export no `bindings` (40 of
the 80 listed). Three forms: fixed `args`; `${query}` in `args`, asked as text or a number;
`{ list, pick }`, which shows what `list()` returns in the chooser's shape and calls `pick`
with the value. A wrong entry is one problem. The text question's placeholder is fixed
("Text for the method"), since a placeholder cannot depend on an earlier answer.
The owner widened the reuse rule by voice: dispatch is written here also at 100 lines or
more; only logic a Spoon already has is not written again.
`tests/spoons.test.js`: 16 pass; 14 broken copies, all caught after one added assert.
Not run against a real Spoon: only CommandLayer is loaded in the app.

## [2026-12-28] done | The icon table as an HTML page
The owner wanted a table of the icons, not a list, and chose the HTML page over a grid
presenter. `codicons.showTable` (Show Icon Table) writes one page with a tile for each of
the 377 icons (glyph, SF Symbol name, codicon name), a filter field and copy on click, and
opens it through `system.open`. New host service `host.pages.write(name, text)`: writes into
`CommandLayer/` under the user's temporary folder. The font is named as `local("codicon")`
and by its file path, for a browser that hides installed fonts.
Seen in the app's browser pane: glyphs drawn, filter and copy work. A first version split
the filter's words with a regular expression whose backslash the template dropped; found on
screen, fixed, test added. Not seen: the page in the owner's browser.

## [2026-12-28] decision | Maccy and Raycast stay
The owner, by voice, on the review's routing question: keep Maccy and Raycast. So the
planned `maccy` and `raycast` plugins and the `snippets` plugin stay; clipboard history and
snippets are not routed to another Spoon. Only the window extras that were never planned
(undo, stepping, saved layouts) go to a Spoon.

## [2026-12-28] decision | The topic stays, the Spoon is made ready to be found
The owner, by voice: it is fine if awesome-hs2 finds the Spoon soon; prepare the Spoon for
it. Done: `minimumHSVersion` 2.0.1 (the only version tested), a description that names what
the launcher opens, and README sections Install, Permissions, Use, Your files and Other
Spoons. The prefixes in the README are read from the plugins' declarations. Open: a
screenshot, and the push, both the owner's. Not checked: that the topic is set on GitHub,
and the list's own rules beyond the review's reading of them.

## [2026-12-28] done | Fourth batch merged, and files behind symbolic links
Merged from workers: `media`, `hammerspoon`, `maccy`, `raycast` (with Raycast's script
commands, as the Lua original had) and `ssh`. Checked in the app: Hammerspoon 2's menu has
"Settings…", which Open Settings selects.
Found by the ssh worker, confirmed in the app: `hs.fs.isFile`, `isDirectory` and
`attributes` do not follow a symbolic link, so a linked `settings.json`, plugin folder or
`~/.ssh/config` read as missing. The host now resolves a path first
(`hs.fs.pathToAbsolute`), and writes to a link's target, not over the link.
`tests/host.test.js` covers it; 8 broken copies, all caught. Limit: `userDir` is watched,
so an edit to a file that is linked from elsewhere is read at the next reload only.

## [2026-12-28] decision | The README chart
The owner chose, after three rounds of drafts, a short workflow: you, presenter, kernel,
plugins, and what the plugins dispatch to. No arguments, files or inner steps.

## [2026-12-28] done | Fifth batch merged
Merged from workers: `keybindings`, `grep`, `selection`, `vscode`, `urlhandler`. None has
run in Hammerspoon 2 yet. A URL can come from any web page, so `urlhandler` is off as
shipped and runs only listed ids; the page still chooses the args, so a listed `shell.run`
would run anything. `grep` has no overall limit on `rg`: it shows the first 200 lines.

## [2026-12-28] finding | `enabled: false` as a plugin's default does not switch it off
`loadPlugin` reads `<name>.enabled` from the person's `settings.json` only, not from
`configurationDefaults`. `urlhandler` checks the setting itself after the load.

## [2026-12-28] done | Recent on `cmd+r`
The owner found `cmd+r` missing. In version 1 it opened the Recent picker (projects, tabs,
windows, apps), not the rerun plugin as the roadmap said; corrected. It needed no contract
change: a picker with sections, and a source `apps.recent` of the apps that run or that
Spotlight has a last-used date for, latest first.

## [2026-12-28] done | Context on `cmd+.`
Merged from a worker. The picker waits for the slow keys (Finder, the browser), so the page
is the first row and the highlight does not stay on the window. A browser that hangs delays
every row.

## [2026-12-28] decision | Finished plugins are merged without asking
The owner, by voice: "You can automatically merge from now on." A worker's branch is merged
into `main` once the coordinator has read it and the checks pass. Pushing stays the owner's.

## [2026-12-28] done | Open With
Merged from a worker. It asks Launch Services through Hammerspoon 2's own calls, not
`osascript`. An app is opened by its path, as two copies can share a bundle id. Limit: a
default set for one single file is not seen.

## [2026-12-28] finding | A menu item is disabled until its app is really in front
The owner picked VS Code's New Terminal and nothing happened. Measured in the app: after
`activate()` the item became enabled after 36 ms in one run and 81 ms in another, and
`appmenus.select` clicked once at 80 ms. The host now clicks only an enabled item of the app
in front, and the plugin tries for up to a second. It also covers every other menu command.

## [2026-12-28] done | github lists and zoxide
Merged from workers. The README chart now has one box of external tools and one dispatch arrow.

## [2026-12-28] done | Browser history
Merged from a worker. The browser locks its file, so one shell process copies it to the
person's own temporary folder, reads it with `sqlite3` and removes the copy. No URL is logged
or saved from this picker. Tabs, bookmarks and typed URLs do save the URL of a pick in
`state.json`, for the ranking.

## [2026-12-28] done | Ambient, and the JSON reader in lib/
`ambient` gives the context keys `clipboard`, `hostName` and `online`. A copy marked as private
is recognised by its types, so its text is never read. `hostName` and `online` are unset until
their first answer. `core/jsonc.js` is now `lib/jsonc.js`, since a plugin may not `require` from
`core/` and browser sites reads files of the person's.

## [2026-12-28] finding | New Terminal in VS Code still does nothing
The owner tried it after 0.15.0 and no terminal opened. With VS Code in front, the item was
enabled and `selectMenuItemByPath` answered true, but no new shell started; the same through
`vscode.newTerminal`. An answer of true does not prove that the app acted. Cause unknown.

## [2026-12-28] done | Window providers and secureinput
`windows.provider` sends the window moves to one chosen tool; a tool that is missing, or a move
it does not have, says so and nothing else moves the window. `secureinput` gives context keys,
and `system` and `media` ask the host at the moment of the press, since a password field lets
go of Secure Input while the launcher has the focus.

## [2026-12-28] done | Browser sites and the web view
`sites` reads commands for a web page from the person's `sites/*.jsonc`; none ship. `match` is a
JavaScript regular expression, not a Lua pattern. The page is looked at again when a command
runs. `webview.open` shows one window. The Lua version's `css` and `js` are not ported, and
`http://example.com` did not load, while `https` and localhost do.

## [2026-12-28] finding | `npm run lint` on main also checks the workers' folders
The worktrees are in `.claude/worktrees`, inside the repository, so an unfinished file of a
worker gives errors on `main`. `npx eslint --ignore-pattern '.claude/**' .` checks `main` alone.

## [2026-12-28] done | WezTerm panes and yabai spaces
Both are on by default, unlike in the Lua launcher, and start no process while their tool is not
running. `hs.fs.attributes` gives a date for a socket, checked in the app, so yabai's can be seen.
yabai is not on this Mac: its plugin has run against invented answers only.

## [2026-12-28] decision | Media keys are pressed while Secure Input is on
The owner chose to press them and warn that they may not have arrived, as the Lua launcher did.
They may get through Secure Input; that is not tested. Other keys stay blocked, with an alert.

## [2026-12-28] done | The roadmap holds open work only
Removed as finished: Repository setup, Spike in the app, Kernel, Host and first launch, Daily
set, Core gaps and the presenter, Enabling plugins, Plugin items for workers. Their results are
in this log. What still has to be seen is one checklist, "See it on screen". Ported from the Lua
launcher: all of its plugins but `developer`, `rerun`, `settings`, `tasks` and `vscodebridge`,
and in `browser` Safari's tabs, the session files and the favicons.

## [2026-12-28] finding | Spoons worth using, from the awesome-hs2 review
The review file is removed: its open points are on the roadmap, this is what else it is good for.
An agent read the code of these Spoons; none was run. Route to one of them before building the
same here. With `bindings` it is a row once it is loaded; the others need `spoons.methods`.
- Clipboard history: ClipHistory (znull), ClipboardHistory (treyg). Text expansion: Snippets
  (treyg). Reading aloud: ReadAloud (treyg). Menu on a selection: PopMenu (cowcfj).
- One-time codes: OTP (cmsj). Colour picker: ColorPicker (treyg). Base64: Basespoon (trypsynth).
- Windows: undo, swap and isolation in `hs_window-gt` (dmgerman), stepping in WindowSteps
  (treyg), saved layouts in windOh (nijaba) through its URL, drop-down apps in QuakeApps.
- Meetings: Mute and Calendar (blagerweij), TeamsControl (hugoh), MSTeams (asp55).
- Tasks: Capture2Todoist (hugoh), Reminder (blagerweij). Slack's switcher: Slack (blagerweij).
- Music and time: `hs_appleMusic-gt`, `hs_countdown-gt` (dmgerman). Sound: AudioPilot (hugoh),
  SpeakerUnbrick (cmsj). USB-C cables: `hs_usbc-gt` (dmgerman).
- Screen: ScreenSharing (cmsj), Presentify, Mouse (blagerweij), MouseCircle (cmsj), KSheet
  (hirendra) for a sheet of an app's shortcuts.
- Others: URLDispatcher and ConfigReloader (cmsj) run by themselves; ModifiersBinding
  (blagerweij) could open the launcher with a double tap of a modifier; RangeLock (hugoh);
  ObjInfo (trypsynth) for the focused element.
- Seen in passing: an app's name can hold invisible characters, so compare by bundle id.

## [2026-12-28] done | Three small faults
- A `settings.json` or `keybindings.json` of only comments is an empty file, not an error.
- Every JSON file of the person is watched, also one folder down (`sites/`), without what the
  launcher writes itself. The host gives them as one text (`host.userFiles()`), so no plugin is
  named. A plugin's own code still needs a reload of Hammerspoon.
- A problem that a plugin reports while it loads carries the plugin's name.

## [2026-12-28] finding | The chooser selects its text when it gets the keyboard
Found by the owner: after `cmd+p` the prefix was selected, so typing replaced it. `hs.chooser`
selects the whole field on each show and has no setting for it. The presenter now puts the caret
at the end through `AXSelectedTextRange` of our own process; measured 9 ms, and it stays there.

## [2026-12-28] finding | The chooser draws the placeholder of the step before
Found by the owner: Git: Checkout to… did not say that it asks for a repository. When the text of
`hs.chooser`'s field is emptied and its placeholder changes at the same time, the field goes on
drawing the old one (seen in pictures of a test chooser). Setting it once more 0.03 s later draws
the right one; changing the text again does not. The presenter does that for an empty field.

## [2026-12-28] finding | cmd+k did nothing on an item in a question
Found by the owner: `cmd+k` failed "now and then" in the list of projects. A trace of the presses
showed two lists with the same rows: `projects `, where it worked, and the question of Open
Project, where the kernel ignored the key. The app in front had no part in it. The kernel now
shows the actions of an item in a question; a plain answer has none. No change to a declaration.

## [2026-12-28] finding | `tabs ` was always empty, and `bookmarks ` did not say why
Found by the owner. Inside `tell application` to Brave the word `tab` is Brave's own tab, so the
fields came back joined by the text "tab" and no line was read: 70 lines, 0 tabs. The script now
takes the character by its number; in the app it gives 70 of 70. The tests give the browser's
answer themselves, so they could not see it. The bookmarks and the history are files that macOS
gives to Hammerspoon 2 only with Full Disk Access: it shows the file, with its size, and reads
nothing. `bookmarks ` now says so once, as `history ` did.

## [2026-12-28] decision | No Full Disk Access for now
The owner leaves it off, so `bookmarks ` and `history ` stay empty; `tabs ` does not need it. The
permission would cover all files for every script that Hammerspoon 2 runs.

## [2026-12-28] finding | An error in the console each time the launcher opened
Found by the owner. `hs.fs.attributes` logs an error for a file that is missing, such as the
bookmarks of a browser that is not installed. The host now looks whether the file is there first.
One error stays: `hs.fs.read` on Brave's bookmarks, "Operation not permitted", as long as
Hammerspoon 2 has no Full Disk Access.

## [2026-12-28] decision | A search's row can go first (`first`)
With many tabs open, a tab that matched stood above the link whose prefix was typed, since found
rows always came after the matching ones. The owner agreed to one optional row field, `first`,
for rows of a `search` source. Only `quicklinks` uses it, for a link's own prefix.

## [2026-12-28] finding | Finder's selection did not arrive
Found by the owner with Copy Path on three files. Finder refused `(get selection) as alias list`
("Can't make … "), so the launcher saw no selection and asked for a file. Making an alias of each
item by itself gives all three. This reached every command that takes Finder's selection. Finder's
own menu item Copy 3 Items as Pathnames is in `menus ` too, and puts the paths on one line.

## [2026-12-28] done | settings.json may name its schema
A `"$schema": "./settings.schema.json"` line, for completion in an editor, was reported as "not a
setting". The launcher now takes it, and the schema allows it.

## [2026-12-28] decision | Four VS Code commands from every app
Open in VS Code, Open File at Line…, Clone Repository… and Open Setting… show in every app, as in
the Lua launcher, when VS Code is installed (`vscodeInstalled`). The commands of its menu bar and
Open in VS Code (New Window) still need it in front.

## [2026-12-28] done | 41 checks seen on screen
The owner went through the launcher one check at a time, with version 0.20.2 to 0.20.11. Seen to
work: files, projects, git, GitHub, zoxide, Search In, Open With, lazygit; windows, menus, Maccy,
Raycast, System Settings, processes, brew; tabs, quicklinks, the web view, URLs that run a command;
calculation, selected text, Copy Path, sound output, the player; the owner's keys, two screens,
codicons, their own shell command. Faults found and fixed: the entries of this day above. What was
not seen is on the roadmap.

## [2026-12-28] done | Media control as a private plugin
A worker ported the owner's `media_control.lua` to a plugin in the person's own folder, outside
this repository. Its 40 tests pass on a fake host. Loaded with its keys off; the real devices have
not been tried.

## [2026-12-28] done | Tasks, the VS Code bridge and Safari's tabs
Three of the plugins that version 1 had and this one lacked. 22 deliberate breaks of the code were
each caught by a test. Safari's scripts were compiled, not run: Safari was not open.
- `tasks`: a task with a variable that only VS Code fills (`${workspaceFolder}`) is a problem and is
  left out. The Lua launcher ran it, and a shell reads such a variable as an empty text, so
  `rm -r ${workspaceFolder}/build` would have been another command.
- `vscodebridge`: off as shipped, as in the Lua launcher.
- Safari is asked only while it is in front, and keeps its last answer.

## [2026-12-28] decision | Core parts for Rerun, Developer and Settings
Agreed by the owner. All are optional additions to contract 3: the hook `picked` in a declaration,
and `cl.getConfiguration`, `getContextKeys`, `getPerformance`, `resetPerformance`, `getLogLevels`,
`getLogLevel`, `setLogLevel`. `picked` gives the command with every answered argument, not only the
row, so a command can be run again without its questions. Times are of sources and context keys.

## [2026-12-28] decision | Views, and a key panel to show them
The owner asked for a panel of icons with one key each, for a split keyboard, and then for the
smaller shape: a view on normal commands, not an interface that a plugin brings. So a picker can
list `commands` and name a `presenter`; both work in `settings.json`. The panel is a second
presenter beside the list, in `host/keypanel.js`, and knows nothing of media.
- `hs.hotkey` takes single letters and the app in front stays in front. Keys simulated through
  `hs.eventtap` reach no hotkey of the app, so the keys were not tested in the app.
- An app icon makes `imageFromCanvas()` grey the whole picture; symbols do not.

## [2026-12-28] done | Rerun, Developer and Settings
Built in three side sessions and merged. Every Lua extension of version 1 has its counterpart now,
except reading Chromium's session files, which needs Full Disk Access.

## [2026-12-28] decision | Three more ways to use the panel
The owner asked for them, to try and to throw away if they do not serve: small tiles at the
pointer for the actions of the selection, a guide for keys in a row, and a home panel whose tiles
are views (as Spacemacs has a tree of keys). `cmd+space` stays the way into the list. All three are
one drawing in `host/keypanel.js` in other shapes; the kernel got the sequences in
`keybindings.json`, `{ picker }` in a view, and `quickOpen` with `item`, `keys` and `presenter`.

## [2026-12-28] done | Group names, a delay, marks and a warning for the panels
Taken from which-key, transient and MenuHammer, on the owner's word. Commands run as before: the
kernel only describes more (`next` on a row, `delay` on a view, the settings `quickOpen.keyGroups`
and `quickOpen.guideDelay`) and the panel draws it. Two entries of a view with one letter are a
problem shown, except commands with a `when`, which may take turns.

## [2026-12-28] decision | No panel at the pointer
The owner tried it: it works, but is not useful, as `cmd+.` and `cmd+k` give the same actions. It is
removed with the arguments `item` and `presenter` of `quickOpen`, which only it used. It is in Git
(`git show 3dcaecf`). The home panel works (owner).

## [2026-12-28] done | A panel for windows
Asked by the owner. The view `windows.controls` holds commands that existed; it is a tile of the
home panel. It closes after a move: the next screen changes what a layout means, and the item of
the window in front is read once per opening. The four corners are left to the list.

## [2026-12-28] done | The usage history of the Lua launcher is copied over
A script run once on the owner's Mac, not in the repository. Both versions rank by zoxide's frecency, so ranks add up;
the Lua launcher keeps times in seconds, this one in milliseconds. 155 of 244 entries (579 of 707 picks) had a counterpart.
Left out: windows and menu items (their ids do not last), paths that no longer exist, and commands without a counterpart.
The state from before is kept beside `state.json` as `state.json.before-import`.

## [2026-12-28] done | Pickers are found by name while typing
Asked by the owner; the Lua launcher had it (`pickerRows`). The `help` plugin gives its rows to the entry
picker with `when: "hasQuery"`, so the untyped list stays as it was; the core did not change. Every picker
with a prefix has a title now. A panel with its own row shares the key of its picker's row, so it shows once.

## [2026-12-28] finding | What of the chooser can be styled
Asked by the owner. Hammerspoon 2's `HSChooser` takes `backgroundColor` (glass without one), `cornerRadius`,
`borderColor`, `borderWidth`, a colour each for text, subtext, query, placeholder and selection, and three
font sizes; the Lua launcher's chooser had no border, shadow or corner radius to set. Tried with a scratch chooser in
four styles. There is no property for the shadow: the source only redraws the window's own (`refreshShadow`). Not
possible: a colour per row, styled parts of a text, rounded selection, a gradient.

## [2026-12-28] done | The look is a setting
Asked by the owner: glass with an orange border, in the settings and not in the code, for the panels too.
`quickOpen.style` takes the twelve look properties of `HSChooser` under their own names; `core/style.js` checks
them, the view carries them, and both presenters draw them. Without it nothing looks different. The panel takes no text
sizes, as its tiles have a fixed size, and has no glass: `hs.canvas` offers none. The app's source of
the chooser was read in full: the font, the row spacing and the shadow are fixed there. Seen on screen in pictures.

## [2026-12-28] done | The rest of Hammerspoon 1's scripts is ported
Asked by the owner. Private files, none in this repository, and all switched off until the switch. The keyboard layer is a
module of `init.js` and not a plugin, so the keys work when the launcher does not. The browser remote is a plugin, as its
Back key must go to the launcher while that is open: one app cannot hold a key twice. Its keys for the page are sent to the
browser itself, past every hotkey. Tests read the bindings from the Lua file and compare them.

## [2026-12-28] done | The seven improvements from the awesome-hs2 review
Asked by the owner. 39 breaks of the new code were each caught by a test; checked in the app where noted.
- Menus: one walk of `AXMenuBar` replaces `getMenuItems` and gives the shortcut too. Same items as before in Finder, Brave
  and VS Code (47, 232 and 52), in 53 to 127 ms. Limits: 4,000 items and 3 s.
- Windows: the source `recent` is the new default, from one `hs.windowfilter` with one listener. 12 ms for 16 windows, so
  slow apps are not skipped: the filter asks nobody when it lists.
- Keep Awake: `hs.power.preventSleep`. The end time outlives a reload (seen in the app), not a quit. Dropped:
  `currentAssertions()`, which gives a process id and no name, so `pmset` stays; it now also reads `NoIdleSleepAssertion`
  and `NoDisplaySleepAssertion`, which browsers and Electron apps use.
- Processes: CPU from the difference in `time=`; the first read still shows what ps says. Before a signal the program's path is
  checked. Dropped: the start time, whose format depends on the locale; the id with the same path is enough.
- `system.paste` and the screenshots wait up to two seconds for held modifiers.
- Icon fonts have a light and a dark colour; keys are shown as `⇧⌘P` and still found as `shift+cmd+p` under `keybindings `.

## [2026-12-28] finding | A time limit on `node --test` leaves the test running
`node --test` starts one more process for each file. A limit that ends only the first (`perl -e alarm`, a subprocess timeout)
leaves a hanging test on a full CPU core. 14 such runs had used a core each for hours. End the process group instead.

## [2026-12-28] decision | Dispatching is the preference, not a limit
The owner: the README should state the core idea of the Spoon, and a plugin can have code of its own. The README has a section
"The idea"; the window layouts are the example of own code (the calculator dispatches to `bc`).

## [2026-12-28] done | The media control has what the other Mac's version got
Asked by the owner. Private files. 51 and 16 tests pass, and 23 breaks of the new plugin code were each caught; the scripts of the home
server were never run, only fakes. A long script runs on its own and writes its exit code to a file, so the launcher finds
its end after a reload too.

## [2026-12-28] finding | A reload ends running tasks, and a setting's listener is silent
Seen in Hammerspoon 2.0.1. A program started with `hs.task` ends when the config reloads. One started in the background by
a shell that has itself ended goes on. `hs.userdefaults.on` did not report a value that the app itself had set 0.5 s earlier.

## [2026-12-28] done | A GIF of the launcher in the README
`assets/launcher.gif`, 14 s, built from pictures of the launcher's window alone (`hs.window.snapshotForID`), so the desktop is not in
it. A search in the root can show private rows (a number matched browser pages): look at every frame before publishing one.
It shows the keys shared with VS Code (owner). The rows of `files ` and `recent ` in it are made up, drawn in a chooser with the same style.

## [2026-12-28] decision | The README is dry
The owner found it too promotional and wordy, "The idea" most of all. That section is now "Design", three sentences. The README describes; it does not
address the reader's needs or praise.

## [2026-12-28] decision | The README names what the launcher does for a user
The owner: how it works inside is not needed at the top. "What it does" lists the functions; the chart and the parts are in "Under the hood".

## [2026-12-28] done | A plugin example in the README, and CONTRIBUTING.md
Asked by the owner. `tests/readme.test.js` runs the example as it stands in the README. The development notes moved to `CONTRIBUTING.md`.

## [2026-12-28] done | The README's install and plugin example work on a clean start
A second Hammerspoon 2.0.1 ran with a temporary home folder (`open -n --env CFFIXED_USER_HOME=<folder>`), so it had no settings and no Spoons. With only
the README's lines it installed 0.31.0 from GitHub, opened and closed; `notes `, a sum and `?` gave the right rows. Not covered: the first
questions of macOS for permissions, as the app has them on this Mac.

## [2026-12-28] done | First release, v0.31.0, and a roadmap clean-up
The owner published the release and a post on Reddit. The roadmap lost what is done (the GIF, the key panels, the port of the old scripts); the ideas
for the panels and the three plugins that are only noted moved to Ideas.

## [2026-12-28] done | The README shows how to order and add lists
"Lists and their order": `sections` for `root`, and a new list of two sources, through `settings.json` only. `tests/readme.test.js` runs the example.
A section whose source is not part of the list is left out without a message.

## [2026-12-29] decision | A menu bar item, then a settings window that writes the person's files
The owner wants a GUI as Raycast and Alfred have. Order: the menu bar menu (`plugins/menubar.js`, built), a settings window that starts with the lists
(prefix, key, sources, what comes first, order), then a prototype of a presenter drawn by a web page, for more forms such as a grid and a preview.
The window may write `settings.json` and `keybindings.json` (owner). The files stay the only place for settings: a write keeps comments and
order, and a file with a mistake is not written. Settings with a list of allowed values get a dropdown.

## [2026-12-29] done | The settings window
A plugin (`plugins/settingswindow.js`), a page (`pages/settings.html`) and a service for its window. It is an interface to the two files: it reads what is
declared through `cl` and writes the files; the core got one reading member, `cl.getSources()`. Layout after Raycast: a table of plugins with
their commands, keys and switches, details on the right (owner). `lib/jsoncedit.js` changes one value in the text. Microsoft's `jsonc-parser` gives the
positions; its own `modify` was not used, as it reflowed the neighbours and dropped comments beside a removed value.
Clicked through in a second Hammerspoon with a temporary home: two sources put first and swapped, a dropdown set, a key added; the comments stayed.
The page sends JSON text: an object lost the order of its fields on the way to Hammerspoon.

## [2026-12-29] done | Settings window: names and descriptions of plugins, the main key, the look
After the owner's first try. A plugin's declaration takes `displayName` and `description`, VS Code's names; every shipped plugin has both, and a test
asks for them. The key set through `hotkeys` in Hammerspoon's `init.js` is shown but not changed: the Spoon notes it as Hammerspoon calls `bindHotkeys`.
Presenter, icon theme and default picker are dropdowns of what is registered, in the schema too. `quickOpen.style` has a form.

## [2026-12-29] decision | A list can leave out a source: `without`
The owner said yes to the new field of a picker. It takes out a source whoever put it there: the list's own `sources` or the plugin that joins the
list. A section of the person's that names a source left out is a problem shown; one that is shipped is skipped. The settings window writes the field.

## [2026-12-29] done | Settings window: lists and sources described, presenter and look in one panel
A picker takes `description`; every shipped list has one. Sources are shown by their plugin's name ("Browser: Tabs"). The look is indented below the
presenter, whose name is "Hammerspoon Chooser" (a presenter takes `displayName`).

## [2026-12-29] done | Settings window: the tab Settings after VS Code's settings editor
The owner did not see what the colour field and the slider do, and asked for VS Code's layout. The tab General became Settings: a search, groups on the
left, each setting with name, description and control below each other, a bar on a changed one. A colour has a field, its code and a labelled opacity; a
sketch of the launcher shows the look while it is changed. The sketch is drawn in HTML, so the glass is only close to the real one.

## [2026-12-29] decision | The settings window names nothing itself
The owner: "we should not give things new labels", the window should be derived from the settings. A setting's name is its key as words, its text the
declaration's, and the key is shown beside it. An object setting can declare `properties` (JSON Schema), and each is drawn as a setting of its own;
`quickOpen.style` is declared so in `core/style.js`, which is also where the chooser's defaults come from. A list's page uses the names of a picker's fields.

## [2026-12-29] finding | A presenter in a web view works, at about twice the opening time
Prototype in a test copy, not in the repository. Chooser: open until its field has the keyboard 68 ms (63 to 72, 5 opens), a key until the rows are handed
over 18 ms (18 keys). Web view, window kept: open until drawn with the keyboard 151 ms (115 to 163, 7 opens), a key until drawn 42 ms (35 to 64, 21 of 21
letters right). The two end points differ, since the chooser does not say when it has drawn. First open after a start: 200 ms against more than one second,
and in one of two runs the web window lost the keyboard on it, so the window has to be made at the start. The app in front is back 6 ms after closing.
Hammerspoon has to be the active app to get the keys, which the chooser does not need. `hs.ax` does not see the field in the page. No glass behind a page.
A test window that takes the keyboard also takes what the owner types: run such a test only when they know of it.

## [2026-12-29] done | Submenus are configured on their panel's page
The owner asked why "Ambilight style" is a list. Each submenu of a panel is a picker, so the window listed it. It is now under "Submenus" on the page of
its panel, with a page of its own behind it. The parent is found by the name (`<panel>.<item>`, `lib/panel.js`), so a picker needs no new field.
The page can be drawn headless with the state of the test host, which takes no keyboard from the owner.

## [2026-12-29] decision | `without` names commands and lists too; the window draws switches
The owner wanted to switch the elements of a fixed list, such as the TV controls, and saw that a panel is a list and that a view needs only the difference
to its default. So `without` takes any name: a source, a command, or a picker the rows lead to. One filter in `compose`, no new field for plugins.
`cl.getRows(source)` lets the window ask for the rows. An element hidden by its state now (the TV is off) has no switch until it is there; a text line has none.
A name that is both a source and a picker leaves out both.

## [2026-12-29] decision | The Lists page is derived too, and the sketch is gone
The owner: the settings should be generated as far as possible. `core/pickers.js` declares the fields of a list as JSON Schema. The settings schema (one
definition, used for each list by name, so an editor completes `pickers`), the checks of `settings.json` and the page all come from it. An array of objects
gets a general form. Drawn by hand: the keys, which are in another file, and the switches, which join `sources`, `without` and what plugins add.
A wrong or unknown field under `pickers` is now a problem shown. The sketch of the style is removed: a colour picker is enough.

## [2026-12-29] decision | The size of the launcher is part of `quickOpen.style`
`width` and `visibleRows` replace the Spoon's variables `width` and `rows`, a hard cut: a config that still sets those has no effect. So the settings are in
the two JSON files; `init.js` keeps `userDir` and, for who wants it there, the key. The key can be in `keybindings.json` as `quickOpen` with `global`.

## [2026-12-29] revisit | Web presenter
Proposed to the owner in the review of the full setup to leave it: twice the opening time and a second way to draw everything. Not answered yet.

## [2026-12-29] decision | The `settings ` list is removed, and the texts say "list" and "source"
The owner: "yes no more settings list". The settings window shows the same with a search, and changes it. Gone with the plugin: the prefix `settings `,
`settings.open`, `settings.copy` and the setting `settings.enabled`. Open Settings opens the window; Open Settings (JSON) opens the file.
The window and the README no longer say picker, view, panel or submenu: each is a list, with a fixed set of commands or drawn as tiles. The column of the
window has one group. The keys in the files keep their names (`pickers`, `picker`, `keyPanel`), and so do the code and `design.md`.

## [2026-12-29] decision | A Keybindings tab in the settings window
The owner: "maybe we also need a keybinding section or tab". One table with VS Code's columns (Command, Keybinding, When, Source): every key in effect,
then the commands and lists without one. The keys of the chosen row are changed beside it, with the same rows as on the other pages. A key whose command has
arguments, or whose command is gone, can be removed too.

## [2026-12-29] decision | The `keybindings ` list is removed
The owner: "Yes, remove it". The Keybindings tab shows the same and changes it. Gone with the plugin: the prefix `keybindings ` and the setting
`keybindings.enabled`. Open Keyboard Shortcuts (JSON) still opens the file.

## [2026-12-29] decision | One sidebar in the settings window, no tabs
The owner asked why Settings needs "Plugins" on top, and sent a picture of Raycast's settings as they are now: one sidebar with a search, the general
pages, then a page for each extension, and one page for all shortcuts. The window follows it: Changed, Quick Open, Keybindings, the lists, the plugins.
The table of plugins with details at the side, taken from an older Raycast, is gone. A plugin's page is made from its settings, with its switch first, and
the part of the Keybindings table that is its own. Keys are changed below their row. VS Code's documentation has the same split: settings in a tree with a
group for each extension, and one table for the keys.
Not taken: icons in the sidebar (a plugin declares none, and a web page cannot draw SF Symbols), aliases, suggested hotkeys, a switch for each command
(a list has those).

## [2026-12-29] decision | The settings window follows VS Code more closely
The owner sent a picture of VS Code's settings: the model is VS Code, and only the old table of plugins had to go. Taken from it: folded groups in the
sidebar (Lists, Plugins), a search over the full width, and lists of texts or numbers edited in place. Nine settings of the plugins now declare what
their list holds, which the settings schema passes on to an editor too. Lists of objects are edited in the file, as VS Code does.

## [2026-12-29] decision | The key of the launcher is a keybinding
The owner: "should we move this into our settings ?", then "Yes, move it". `alt+space` is shipped by `plugins/workbench.js` as `quickOpen` with `global`, so
it is listed and changed like every other key, and it is there when `keybindings.json` does not parse. The Spoon guide leaves hotkeys to the user, so
a hotkey in `init.js` still works and replaces the shipped key: an existing config sees no change.
A `global` key of the first list closes the open launcher. Before, only the hotkey of `init.js` did; one from the file opened it again.

## [2026-12-29] decision | Lists and plugins have the same head, and a plugin's page shows its lists
The owner: a list needs an Enabled too, and "since plugins provide lists, i think the lists enabling should also be shown in the plugin setting". Title,
switch and description are on top of both pages. A plugin's page has its lists with the switch of each, the same setting as on the list's own page.
`cl.getPlugins()` names the pickers a plugin declares, since a list that is off is known nowhere else. The list the launcher opens with has no switch.

## [2026-12-29] decision | The presenters are plugins
The owner, on a section for presenters: "Don't we go into the direction of like everything is a plugin, so they would also just be plugins?", then "yes build it".
`plugins/chooser.js`, `keypanel.js` and `keyguide.js` declare what `host/` draws; the kernel registers no presenter itself. The seven properties only the
chooser draws (`width`, `visibleRows`, `textSize`, `subTextSize`, `querySize`, `queryColor`, `placeholderColor`) are its settings, `chooser.width` and so on;
`quickOpen.style` keeps what all share, and names the new place when it holds one of the seven. A presenter puts its own over the shared style with `style()`.
A shipped list whose presenter is off is a plain list, and no mistake. The chooser has no switch: the kernel falls back on it. `quickOpen.presenter` is
`"chooser"` by default, no longer empty. Limits and colours are checked for every setting now, in `settings.json` as in the window.
The page "Quick Open" keeps its name: it is VS Code's, and comes from the keys.

## [2026-12-29] decision | A plugin declares what it requires
The owner: "maybe the descriptions of the plugins could be a bit more precise, e.g. Github only says it needs gh", then "or we could have a requirement thingy".
`requires: { name, install, program | installed }` in 13 plugins; the settings window says whether it is there and, when not, how to install it.
The descriptions say what the plugin does in one to three sentences, 280 characters at most. Where it passes work on, the last sentence
names the tool ("The list comes from Spotlight."), after the owner: "that the plugins make a bit transparent how they work". Nothing is switched off by it: a plugin still answers for itself when its program is missing.

## [2026-12-29] decision | The tools that plugins name are links
The owner: "Maybe we should even add links to the tools so people can go and see what we leverage". `links: { word: url }` in a declaration; the word is a link
in the description and behind "Requires", so there is no extra line. The page sends the plugin and the word, and only a declared address is opened.
The `bc` of macOS is Gavin Howard's, not GNU's. Small Unix tools with no page of their own (ps, pmset, osascript) have no link.

## [2026-12-29] decision | A setting can say that it holds commands
The owner, on the menu bar's list: "it could be kind of a type, since I think commands exist at multiple places", "some type of type hint in the setting", then "yes build it".
`format: "command"` on a text or on the `items` of a list, as `color-hex` does for a colour. Used by `menubar.commands`, `urlhandler.commands` and
`projects.opensWith`; the first two lost their own check. Args stay in the file: the window shows and keeps them. The `commands` of a list are left for later,
since an entry there can be a list too and has keys and icons.
The owner on values the window did not show: "do we, at other places, hide things?" A value whose form is not declared had only the button to the file; it is now shown above it.

## [2026-12-29] decision | Every shipped setting declares its form and can be changed in the window
The owner: "we should declare everything", "i think most things should be editable", and "we should still allow users do bring plugins without this support. so we keep plugins diy simple".
The seven settings that only the file could change (`quicklinks.links`, `shell.commands`, `applescript.scripts`, `raycast.commands`, `windows.layouts`,
`spoons.methods`, `quickOpen.keyGroups`) say what they hold; a test asks this of every shipped plugin, and none of a person's own. A part that is a list or an object is a field with JSON.
finding: VS Code draws lists of plain values and objects of plain values, and sends everything nested to "Edit in settings.json" (its contribution points page), so
this goes further. JSON Schema draft-07, 7.2: "Implementations MAY add custom format attributes"; `color-hex` is one of VS Code's, `command` is ours.

## [2026-12-29] decision | One check for the files and the settings window

`core/schema.js` checks a value against its declaration, down to the entries of a list, when `settings.json` is loaded and when the window changes it. A review found that the file was checked at the top level only: of 14 wrong settings, one was reported. Six plugins checked their entries by hand; those checks are gone, but for "a method, or a list with a pick" in `spoons` and "is a folder" in `raycast`. A wrong property is left out. A wrong entry of a list is left out whole, because half an entry could run something else than the person meant.
The declarations take the words of VS Code's settings: its types, limits, formats, `enumDescriptions`, `order` and `deprecationMessage`. Left out, as nothing here needs them: the Markdown versions of the texts, `scope`, `tags` and `ignoreSync`. A presenter, a theme or a list that does not exist is named when the file is loaded, and the default is used.
The launcher's colours have no fixed default: macOS draws them after light and dark mode. Their descriptions say so.

## [2026-12-29] done | The settings window does not lose what a person wrote or typed

Found by a review that made 112,000 random edits and clicked quickly. An edit changes only the parts of a list or an object that differ, so the comments in it stay; the result is read again before it is written, and refused when it would not read. A change is refused while a file is newer than what the page shows, and the page takes no click between a save and its new drawing. A list or an object with a wrong part in the file is not saved over: the part is not on the page and would be lost. A refused form keeps its text.
A shipped key that `keybindings.json` removes (`"command": "-id"`, as in VS Code) stays in the Keybindings table, struck through, with a button that puts it back.

## [2026-12-29] done | The settings window shows everything that is changed or wrong

From the same review. "Changed" has the changed lists and keys too, removed keys included. The header counts the problems and opens all of them; one that names a setting is also shown there. The plugins `workbench` and `settingswindow` say `needed: true` and have no switch: without them only the file brings the launcher or the window back. Every key can be reached with Tab, the focus stays near what changed, Enter adds, cmd+F searches. The search finds the fields of lists. A prefix that is a word gets its space. The parts of an entry have a `description`.
A part of a plugin's declaration that does not read is one problem and is left out; it stopped every plugin before. A default that does not fit its declaration is a problem too.

## [2026-12-29] done | A plugin for macOS's Spaces

`plugins/spaces.js` over `hs.screen`: the desktops and fullscreen apps as rows, go to, next, previous, add, remove, and Mission Control, App Exposé and Show Desktop as commands. Hammerspoon 2 does it by opening Mission Control and clicking there, with private macOS functions for the list, so a macOS update can break it.
Left out: names for desktops (macOS has only numbers) and moving a window to another desktop (Hammerspoon 2 has no call for it).

## [2026-12-29] done | The order learns from what is typed, commands in a row, conditions in lists, project tasks

From the review of other launchers, chosen by the owner. A pick is remembered for the text it was typed for, up to 24 characters, in `state.json`.
`runCommands` and `when` on sections and entries have VS Code's names. `${input:Question}` and `${pick:one,two}` ask; VS Code keeps its questions in a list `inputs` beside the tasks, which is read for a project's tasks, but one line is enough for a command of one's own.
The tasks of a project run after a question that shows the command line. The yes is kept as a hash of the file, so a changed file asks again; without it, a cloned repository could run anything. `dependsOn` and variables that only VS Code knows are named and not run.
A quicklink with a context key that has no value is not opened: a search for nothing would look like an answer.
Set Keybinding… is offered only where the row is the same tomorrow: a command, a list, a row that carries its `args`, or one with a path. A window or a tab has none.
Confetti is Raycast's own link. A question to `claude -p` needs no plugin: it is a shell command with `"output": "window"`.

## [2026-12-29] done | Actions of one's own, and an entry in the right-click menu

`plugins/actions.js`: a setting with what each action is for, a pattern, a condition, and an address, a command line or a command. After `selectionActions` and `fileActions` of the owner's VS Code extension; the two settings are one here, and a text is matched anywhere in it.
Contract: a source can have the mode `"actions"`. Without it the kernel would need to know this plugin, or each action would be a command in the palette.
A value is filled into a command line once, as one quoted word, and never as a part of the line: selected text can come from a web page. A test runs the result in a real shell.
The right-click entry is two macOS Quick Actions, one for text and one for files, made by a command after a question. macOS gives no program a way to change another app's menu. They only open the list `context `, and carry nothing: any web page can open such an address too.

## [2026-12-29] done | Entries of a setting are short rows, after PopMenu

PopMenu.spoon2 (cowcfj) shows each action as a name, a key, a line and a switch. An entry with more than two parts is now one line in the settings window, and opens into its form; Your Actions showed nine fields for each. Only one is open at a time.
finding: PopMenu draws its window with `hs.ui` controls and does its own scrolling, paging and dragging with an event tap, in 56 kB. A web page gives all three.

## [2026-12-29] done | Plugins for command line tools

Chosen by the owner from the list of the research: `uv` with the packages of an environment, which covers pip, `tldr`, `duckdb`, `units`, `claude`, `qrcode`, `say`, `fortune`. Not chosen: pandoc, yt-dlp, m1ddc.
On this Mac are uv, pip3, claude and say, and no pipx, conda, poetry, pyenv or ruff. `uv pip list --python` reads any environment, so pip needs no plugin of its own. tldr, DuckDB, qalc and fortune are not installed: their plugins are written after their sources and documentation and have not met the real programs.
qalc can run programs (`command(...)`), so only a number and two units of one word reach it.
Claude gets the text on its input, without tools, settings, MCP servers or a kept session; the conversation is in memory and is sent again with a follow-up.
The QR code needs no program: Core Image draws it through `osascript`. A test reads one back.

## [2026-12-29] done | Bluetooth and translation, through Hammerspoon

`bluetooth.js` and `translate.js`, chosen by the owner; `networkQuality` and the confetti tool were not.
finding: macOS's language recogniser takes "The cat sat on the mat" for Turkish (0.53, English 0.29). Its own hints are too strong the other way: with English and German as hints, French became English. Its guesses are taken, with ten times the weight for the languages of the setting; 12 of 12 sample texts were right.
A language pair that is not downloaded is named with where to download it.

## [2026-12-29] done | Claude Code's sessions as rows

`claude agents --json` lists the running sessions with their folder and whether each is idle or busy. Those that wait for the person come first.
finding: the app opens a session with `claude://resume?session=<id>&cwd=<folder>`. Anthropic's page on its links does not name it, but Raycast's extensions use it; it can change. A terminal does not say which tab runs a session, so it only comes to the front.
No Hammerspoon Spoon does this. Similar: claude-ping (Hammerspoon module, a reminder through hooks), Waiting and AgentPulse (menu bar apps).

## [2026-12-29] decision | Radarr and Sonarr: only their search

One plugin opens `<address>/add/new?term=…`, for a typed title or the IMDb page in front. No API key. Both pages read `term` from the address, and both searches take `imdb:<id>` (read in their sources). The page's title tells a film from a series; when it does not, both are offered.

## [2026-12-29] done | How settings are declared is documented

It was one cell of a table in `devdocs/design.md`. Now it is a section there, with the control each form gives and how the window writes, and a shorter one with an example in the README. A test loads both examples and checks the links to headings.

## [2026-12-29] revisit | Claude: questions open in its app or its command line tool

The plugin ran `claude --print`, showed the answer in a window of its own and kept the conversation for a follow-up. That was a small chat client, against "a feature implements no command logic of its own" (owner: "should we just dispatch?"). Now a question opens in Claude's app, filled in but not sent, or in a terminal with Claude Code, by `claude.openIn`. `claude.model` and Ask Follow-Up are gone; neither was released.
In the terminal the question is sent at once, so Claude gets no tools there: a selected text can hold instructions. The app cuts a link's text at about 14,000 characters, so a longer one is refused and not sent in part.

## [2026-12-29] revisit | Radarr, Sonarr and IMDb are a plugin each

One plugin `arr` had the prefixes `movie ` and `series `. Each app is now a plugin with its own name as the prefix and in its settings, as the other tools are; `lib/arr.js` holds what they share. `imdb ` searches IMDb. `arr` was not released.

## [2026-12-29] decision | A short README, and the detail in docs/

The README had 411 lines, most of them a reference (owner: "it should not be bloated. better have good documentation. the readme is really human facing"). It keeps what the launcher is, how to install it, the first keys, the settings window and the links.
`docs/using.md`, `docs/configuration.md` and `docs/plugins.md` hold the rest. `docs/reference.md` lists every plugin, prefix and setting; `tools/generate-reference.js` writes it from the declarations, and a test fails when it is out of date.
A test loads every example of the configuration page with all shipped plugins, and checks each link between the pages. The generated part of the README comes from the overview in `init.js`, which is shorter now.

## [2026-12-29] done | qBittorrent: the active downloads

`plugins/qbittorrent.js` is a panel that reads the list every two seconds while it is shown; a pick pauses or resumes a download.
Sign-in: none, for networks that qBittorrent lets in without one, or an API key (qBittorrent 5.2 and later). No user name and password: they would need a session cookie, and a key can be revoked. The key is in the Keychain under the address, so another address never gets it; the person types it into the question of `security`, and curl reads it from its input.
Pausing is `torrents/stop` and `torrents/start`, the names since qBittorrent 5.0.

## [2026-12-29] done | A key in a Yes/No question is no answer

The question took every key for No. It treats a key as the other questions do now: `cmd+k` does nothing there, and a key that opens a list leaves for that list.

## [2026-12-29] decision | Plugins do not clutter the lists

Owner: "it would clutter many people". A new user got about 150 commands, some of them for programs they do not have.
Radarr, Sonarr, qBittorrent, IMDb, QR Code and Fortune ship switched off. A plugin says so with `configurationDefaults`; the kernel loaded such a plugin all the same before, and does not now.
Commands of a plugin whose program is missing are not hidden (first plan) but last, marked, and say what to install (owner: "maybe they should just have low priority in the list"). They stay registered, so a key for one is no mistake on a Mac without the program, as the files are often shared between Macs.

## [2026-12-29] decision | The website is about Command Layer, not a list of Spoons

Owner: the landing page is "for repositories that ship multiple spoons"; keep "Learn more", "just make it suiting for our setup".
`tools/generate-site.js` makes the site from the README and `docs/`, so nothing is written twice. The template's `generate-docs.js` still makes the page on the options of `init.js`.
The generated "The Spoons" section of the README is gone, and with it `npm run readme` and its workflow. `npm run reference` updates `docs/reference.md`.

## [2026-12-29] decision | The documentation is kept with the code, and is one file for a coding agent

Owner: "make sure that the documentation stays up to date", and people who add a plugin can "feed the documentation to Claude Code".
The rule is in `CLAUDE.md`, `AGENTS.md` and `CONTRIBUTING.md`. The website has `llms.txt`: the README, `docs/` and `devdocs/design.md` in one text, made by `npm run docs`.

## [2026-12-29] done | A start page, a preview and forms

The owner chose all three from a comparison with VS Code, Raycast and Alfred ("yes build a preview. we can mark it as experimental").
Start page (`plugins/welcome.js`): made from what the plugins declare. It opens by itself when `settings.schema.json` is missing, which the launcher writes on its first start.
Preview: a canvas beside the Hammerspoon Chooser (`chooser.onSelectionChange`), not the web presenter of the prototype. So the list opens as fast as before and keeps the keyboard. The web presenter is dropped.
A file is looked at with `stat` first, since reading one that is only in the cloud downloads it. A binary file gives no text through `hs.task` and falls back to its icon.
Forms (`plugins/form.js`): no shipped command has two questions that do not depend on each other (a branch depends on the repository). What has them are the person's own commands, links, scripts and tasks. So a form is a command that `lib/fill.js` calls, and the kernel did not change.
A shell command given as a list read its context keys after the first question, when another app may be in front. It reads them before now.
Found on the way: links did not take `${input:…}`, though the documentation said so.
The settings window, the start page and the form are one kind of window (`host/services/pagewindows.js`); closing one gives the focus back.

## [2026-12-29] done | System actions, aliases, favorites, a calendar, dictation and chosen fallbacks

The owner chose all six from the comparison with Raycast's built-in extensions.
Restart, shut down, log out, the trash and dark mode run through AppleScript, since `hs.*` has calls for sleep and the screen saver only.
Dictation: no `hs.*` call starts it. Finder, VS Code, Claude and Brave each have "Start Dictation" in their Edit menu, so the command picks it there.
Favorites are a list of commands in `settings.json`, written through `settingswindow.set`. What a row runs is worked out in `lib/whatruns.js`, as for a key.
Events and reminders come from `hs.eventkit`. macOS is asked only by a pick, never by opening the list.

## [2026-12-29] done | The commands of a plugin in the settings window

The owner's wish, after Raycast's settings: the section is called Commands and shows the icon, and a command can be switched off there. When and Source stay, as in VS Code; the word is keybinding.
A command that is off is named in `quickOpen.without`, like `without` of a list. It keeps its keys, as in a list. An app or a file whose command is off stays.
The page gets the icons as pictures (`host/services/icons.js`), only for the commands it shows: 198 take about 0.3 s. They are Apple's SF Symbols, whatever the icon theme.

## [2026-12-29] done | The text comes back, search history, the screen and categories

From Raycast's settings, chosen by the owner: Pop to Root Search (`quickOpen.preserveInput`, VS Code's word), Search History, and the screen as a setting.
The chooser selects its text when it opens; the launcher puts the caret behind it. For a text from last time it does not, so typing replaces it.
Arrow up is a hotkey only while the first row is highlighted and the field is empty or holds a text that was brought back (`host.onListKeys`). Otherwise the list has its arrow keys, also held down.
Only texts something was picked with are kept, at most 100, in `state.json`. An answer to a question is not.
The settings of the launcher have a `category`, which is their page in the settings window: General, Search, Appearance, Keys. The owner asked for categories, not tabs.

## [2026-12-29] finding | Submenus as favorites

Rows that open a list were counted for the order already, under the same key as their favorite.
As favorites they lost their icon, escape closed the launcher instead of going back, a command's row in `?` was kept as a list that does not exist, and a group of keys could not be kept.
A submenu that belongs to one entry (`panel.each` with `items`) is no favorite and takes no keybinding: only its row knows the entry.
A settings pane, a shortcut, an SSH host, a task, a bookmark and a link that takes text could not be one either: their rows had no `path` and did not name their item in `args`. Now they do, so they can have a keybinding too. No new field was needed.

## [2026-12-29] done | A quieter sidebar and an About page

Lists and Plugins start unfolded, without an arrow; a click on the title folds them and shows how many there are.
The lists of a plugin that is off are not shown, also not those the person changed. A list that is itself off stays, greyed, so that it can be switched on again.
About shows the version and links to the changelog (the releases on GitHub), the code and the documentation.

## [2026-12-29] done | A compact launcher and the match type

`quickOpen.compact` gives the presenter no rows while the first list has no text; the chooser's height follows its rows. It is off by default, and a list that is opened by its key always shows its rows.
`quickOpen.matchType` has VS Code's words for its lists (`workbench.list.defaultFindMatchType`) and is fzf's own exact mode. Raycast has three steps; a middle one would need a score of our own, so there are two.

## [2026-12-29] decision | Settings that belong together are shown together

On the page Search are also the aliases, the favorites and the field `textCommands` of the first list, beside the fallbacks. They keep their own pages, and aliases and favorites stay plugins.
A plugin's setting asks for this with `category`, the field the kernel's settings had already. The search and Changed count such a setting once.

## [2026-12-29] done | An alias, a keybinding and a switch for each app

The page Applications of the settings window has a table of the apps, like that of commands. Its parts were there: the switch writes `apps.ignore`, the alias `aliases.commands` with the app as its argument.
`lib/whatruns.js` makes the row for a kept entry (`rowFor`), for favorites and aliases alike, so an app found by its alias has the actions of an app.
Which plugin has such a table is a constant of the page (`THINGS`). A second one would be a reason to let a plugin declare it.
The settings of the key guide moved from a page Keys, which read like Keybindings, to the top of the page Keybindings, folded: they matter only with keys pressed one after the other.

## [2026-12-29] finding | What the Hammerspoon Chooser can draw, from its source
Read at tag 2.0.1 (`Modules/hs.chooser/Views/`). A row is fixed: an image of 32 points, `text`, `subText` below, `⌘1` to `⌘0` at the right. No headings, no text at the right,
no footer; other fields of a choice are handed back and not drawn. All rows have one height, and the height of the list is rows times that height, so a heading is more work there than text at the right.
A row with `valid: false` as a heading is dimmed, takes a whole row and a `⌘` digit, and the arrow keys stop on it. `frame` and `onSelectionChange` are the only ways to put something beside it.
`hs.ui.window` is native too, but has no text field, no scrolling and no glass, and is a normal window, not a panel that leaves the other app active. So a list of our own needs a web view (measured above).
The project takes such requests: colours (#236, 8 days), text sizes (#226, 14 days), `onSelectionChange` (#390, 2 days), `frame` (#449, the same day).

## [2026-12-30] done | The key beside a command works now, and a removal respects its condition
Found by reading VS Code's source against ours. The key shown was the newest one, also when its `when` did not hold; now it is the newest that does. A condition on the row or the list is not known there, so such a key is shown.
A `-command` entry with a `when` removed every key of the command. It removes the keys with the same condition now, and one that matches none is a problem. VS Code compares by implication, so `a` also removes `a && b`; here the conditions must be the same, spaces aside.

## [2026-12-30] decision | The order is a plugin's: rankers
The owner wants the last used command on top (Zoom In several times), and rankers that can be swapped. Read before: how about 25 tools rank, and VS Code's palette in its source at 1.151.1.
They differ in what counts as use, in what use does once text is typed (nothing, tie-break, bonus, first), and in learning per text; these are the three settings of `plugins/ranking.js`.
The old rule could not promise the last used row on top: used three times within an hour beat used once a minute ago. The default is now `recency` with `bonus` and learning.
The ranker keeps its own numbers (the owner's idea, after zoxide), the kernel only saves them. Old picks fade with each new pick (Albert's rule), not with the clock, so a holiday changes nothing.
What was picked for a text no longer fades. The numbers of `state.json` up to 0.70 are taken over. An application's internal command no longer counts as used beside the row that was picked.
The actions of `cmd+k` have a fixed order: with the last used first, return would run the last action on any row.

## [2026-12-30] done | Matching by words, and settings that come close to other tools
`quickOpen.matchType` has `words`, after the filter of VS Code's command palette. Matching stays in the core (asked by the owner): it also says which letters were hit, and three ways cover the tools read.
The Search page starts with matching and ranking. A plugin can declare `presets`; the ranking plugin has ten. Left out: tools with learned weights (smart-open, JetBrains), and those that do not publish their rule (Spotlight, Alfred, LaunchBar).

## [2026-12-30] done | Run and keep the launcher open: shift+return
`quickOpen.acceptInBackground` (VS Code's name for it, there on the right arrow in some lists), as a keybinding a person can change. It is `after: "stay"` for one pick, so every row has it. Raycast uses shift+cmd+return for Paste and Keep Window Open.

## [2026-12-30] done | A line after a file name, and typed paths
`name:12` in Files opens the editor there. A text that starts with `/` or `~` lists that folder, in the first list and in Files, and is not searched by name. A hidden file shows once its dot is typed.

## [2026-12-30] done | On or Off beside a command that switches something
A command declares `toggled`, a `when` clause over context keys (VS Code's name). Toggle Dark Mode, Toggle Microphone Mute and Toggle Full Screen have it. A slow key fills in after the list is drawn. Keep Awake has two commands of which one shows, so it needs none; VS Code's own toggles are left out, since only its menus know their state. `quickOpen.showToggled` turns it off.

## [2026-12-30] finding | Ways of matching in other tools
fzf, rofi, Raycast, Alfred, LaunchBar, VS Code, JetBrains, Albert, PowerToys, orderless, nucleo, fuzzysort, uFuzzy, Fuse.js, Typesense and Algolia were looked at. Three ways cover nearly all; the rest are options that go with every way (case, accents, word order, typos) or signs in the text.
Not taken: regex and glob (a half-typed one is invalid), two mistakes or mistakes in normal results (noise in short titles), tf-idf (for long texts), pinyin (a large table). Open: a strictness like Raycast's, whose rule is not public; `words` and `contiguous` already find less.

## [2026-12-30] done | Accents, capitals, word order and one typing mistake
`GIT` found nothing before, since a capital counted; now `quickOpen.smartCase` asks for that. `words` finds words in any order, below those in order. `quickOpen.typoTolerance` runs only when nothing is found. Measured in node with 5,000 rows: fuzzy 10 to 20 ms, words 1 to 12 ms, the guess 9 ms.
fzf's `$` is left out of the documentation: it looks at the end of the keywords, and a command's id is one.

## [2026-12-30] done | Other words that find a command
VS Code finds commands by similar words with tf-idf over its descriptions. Here a command declares `keywords`, as a row does: with about 150 short titles that is exact, and a person sees why a row is there. A person's own words are aliases.

## [2026-12-30] decision | Sections belong to the rows, and the presenter draws them (contract)
A row can have a `section`, given by its source or by a picker's `sections`. Until now the kernel wrote the title into the first row's description, so a presenter with real headings would have shown it twice. The built-in chooser cannot draw a heading (see the finding on what it can draw) and still names the section on its first row. Asked by the owner: support sections even though the chooser does not draw them.

## [2026-12-30] done | Two commands of one title show their ids
As VS Code's command palette does.

## [2026-12-30] decision | Words that mean the same are one table for every row
`keywords` on a command helps only commands whose author thought of the word. `core/synonyms.js` holds groups (`restart, reboot`), and a title with one word is found by the others: commands, apps, settings pages and menu items alike. `quickOpen.synonyms` adds a person's own. The match counts as one in the keywords, so a title with the typed word comes first. Asked by the owner: "it's really annoying if we don't find the thing because it's named differently".

## [2026-12-30] done | Strictness and more typing mistakes
`quickOpen.matchStrictness` (default medium) leaves out a fuzzy match whose letters are scattered inside words; before, `dspl` found "Show Problems". `quickOpen.typoTolerance` is a number from 0 to 4 (default 2), at most one for every four letters. Regex is left out: a half-typed one is invalid, and `^`, `!` and `|` do most of it.
Worst case in node, 5,000 rows that all match: 20 to 40 ms; the first text of a list 50 ms.

## [2026-12-30] finding | Why the console opens with the settings window
A window made with `hs.ui.window` belongs to Hammerspoon 2: its name, its Dock icon. A click on the icon, or launching the app again, shows the console by default ("When launched while running", Advanced). With "Call hs.onRelaunch" it calls the config; the settings window answers that, unless the person's own config does. An icon and a name of its own would need a separate app.

## [2026-12-30] done | Recently used, then the others
After VS Code's palette, which shows the last 50 used and then the rest by name. `ranking.history` is the number, `ranking.unused` the order of the rest, and `ranking.sections` the headings. The rest stays as the list gives it by default, since tabs, windows and events have an order of their own; the commands themselves are now by name.

## [2026-12-30] done | New Tab and New Window from any app
The menu items of an app are in the first list only while it is in front. These two are commands of the browser plugin through AppleScript, in the browser in front or the default one.

## [2026-12-30] done | More words that mean the same, and menu items from any app
`core/synonyms.js` has about 140 groups. `keywords` stays: rows use it since the start for what no table knows, as a tab's address or an app's file name; on a command it is for a word that fits only that one. A text of up to three letters matches there only at the start of a word (`end` found "agenda").
A menu item kept as a favorite now starts its app. Two titles that differ only by the dots or in capitals show their ids too.

## [2026-12-30] done | WiiM plugin, off at first
Finds the speakers with Bonjour (`host.network`), and only once it is used, since macOS asks for the local network. Every option of a speaker is a command that takes the speaker's name. Built from WiiM's HTTP API document, version 1.2; `EQGetBand` and `getAudioInputCapbility` are not in it, so the plugin works without their answers. Left out: alarms, playing a URL, groups.

## [2026-12-30] finding | A panel can show another plugin's live rows
A picker may name any source, and a source redraws every open list that has it. So the kernel and the contract stay as they are; `panel.from(source)` in `lib/panel.js` puts such rows in their place.

## [2026-12-30] done | Run without History, and words of the person's own
`quickOpen.acceptWithoutHistory` is an action on each row that runs a command. "Add Search Words…" writes the row's title and the words as a group of `quickOpen.synonyms`: no new setting.

## [2026-12-30] finding | The Dock's menu of an app cannot be read
Its items exist only while the menu is open on screen. The menu bar of any running app can be read from behind, by `hs.ax`.

## [2026-12-30] done | Menu items of chosen apps, always in the first list
`appmenus.apps`. Only the wanted menus are read, on each opening: 3 to 9 ms for a File menu, so there is no cache at the start. The File menu is found by its place, not its name, which depends on the language. What is grey from behind is left out unless it is named.

## [2026-12-30] finding | The text field has the keys back after escape
The owner sees the focus not going back. Letters typed after escape arrived in the text field in Brave, in TextEdit, and with a window of Hammerspoon open behind. So it is not reproduced and nothing was changed. `HSWindow.focus()` gives the keys back but repeats that after 0.3 s, which would take them from a launcher that opened again; `HSApplication.activate(false)` does it once.

## [2026-12-30] finding | `hs2` gives any program Hammerspoon's permissions
Found while testing: a window was closed through `hs2` after macOS had asked the owner about AppleScript. `hs.ipc.start()` in the person's `init.js` lets every program that runs `hs2` execute JavaScript in Hammerspoon.
Decision (owner): the README warns of it near the top, and Claude is to be kept from `hs2` except in this repository. Other programs are left out of it.

## [2026-12-30] decision | Only the top section of the File menu is listed from another app
Owner's wish. In Brave, Claude, VS Code and TextEdit it holds what opens or starts something; closing, saving and printing come after the first line. `sections` in an entry of `appmenus.apps` takes more. In the Finder the first section ends with closing.

## [2026-12-30] finding | What can keep an agent from Hammerspoon's permissions
- `hs2` reaches Hammerspoon through the Mach service `net.tenshu.Hammerspoon-2.ipc`. Under a macOS sandbox that denies the lookup of that name (`sandbox-exec`) `hs2` cannot connect, whatever script calls it. A check of the command's text cannot promise that.
- With `hs.ipc` stopped no program gets in that way. In the owner's dotfiles nothing but the development of this Spoon uses `hs2`.
- Keys sent to the launcher need the Accessibility permission, and a program that has it controls the Mac without the launcher.
- The files in the config folder are run as code by Hammerspoon, so a program that may write there has its permissions too.

## [2026-12-30] finding | Claude's message box has the focus back 0.1 s after escape
Read through accessibility with Claude in front: the message box had the focus before, nothing had it while the launcher was open, and the message box had it again 0.1 s after escape. So opening and escape alone do not lose it. Not checked: closing after a command was picked, such as starting music.

## [2026-12-30] finding | The lost focus is real, but intermittent
Seen twice with Claude in front: once by the owner, once in a test that opened with `cmd+space` and closed with escape. Then the app in front reports no focused field until one clicks into it. In 11 later rounds (`cmd+space` or escape to close, open for 0.15 to 1.5 s) the field had the focus back within 0.35 s. Once lost, `HSApplication.activate(false)`, setting `AXFocused` on the field, and `focus()` on the app's focused window did not bring it back. A helper in the running Hammerspoon tries the window that was in front before and switching to Hammerspoon and back, and notes which works.

## [2026-12-30] decision | `hs2` stays on until the launcher is finished
Owner. Only the development uses it. Until then the owner's global `CLAUDE.md` tells Claude not to use it outside this repository; that is an instruction, not a lock. Afterwards `hs.ipc.start()` goes out of the `init.js` (ROADMAP).

## [2026-12-30] done | Displays, keyboard layouts, confetti, a voice experiment, `lib/keychain.js`
Owner's wish after reading Hammerspoon's API.
- `displays`: one mode for each size. A new one goes back after 15 seconds unless kept, as a size the display cannot show leaves no picture. The brightness of an external display goes through `betterdisplaycli`.
- Confetti is our own (`hs.canvas.animate`), so `raycast.confetti` is gone; the command is `confetti.show`.
- `lib/keychain.js` is the code that qBittorrent had, for any plugin. It keeps `security` and not `hs.keychain`: with `security` the person types the key into the Keychain's own question, and the launcher would need a field for passwords otherwise.
- `voice`: `hs.voicecontrol` is `NSSpeechRecognizer`, a fixed list of phrases. So it is input beside the keys and no presenter.

## [2026-12-30] finding | Ways to steer a launcher by voice
- A fixed list of phrases (ours now, Talon's command mode): sure and private, but one has to say the words as they are.
- Speech to text into the search field, then the launcher's own ranking picks: free words, synonyms and typing mistakes work as with keys. macOS's dictation could fill the field without any code; `yap` (Homebrew, macOS 26) is a command line tool on Apple's SpeechAnalyzer that could give the text. Neither is tried.
- Speech to a language model that gets the commands as tools: understands sentences, slow and the most to build.
- macOS's own Voice Control: a custom command can open a URL, which `plugins/urlhandler.js` takes.
Raycast has dictation and Dictate to AI (text to its AI chat), not voice for its commands, as far as its news say; Alfred has none of its own, its forum points to macOS's voice commands with an external trigger.

## [2026-12-30] done | Confetti became the plugin Effects
Owner's choice: fireworks, snow, rain, thunder and emoji rain too, and no broken glass. An effect is data (elements and timed changes) in `host/services/effects.js`, so a new one needs no drawing code. `confetti.show`, never pushed, is `effects.confetti`. Thunder flashes twice at most, as fast flashing can harm.

## [2026-12-30] done | Send with AirDrop
Owner's wish for the phone. macOS's AirDrop takes files and links but no text (`canShareItems` says no), so a text goes as a small file that is deleted afterwards. Selected text that looks like a path is sent as text: `hs.sharing` would take it for the file. Universal Clipboard is macOS's own; no call was found to start it or to choose a device.

## [2026-12-30] done | Richer fireworks and thunder
Owner: both were boring. Fireworks: ten rockets that climb, burst as balls, golden willows, rings and a heart, glitter, and end with four together. Thunder: clouds, rain, and three branched strikes, more than a second apart as fast flashing can harm (instead of two flashes). `scene()` in `host/services/effects.js` builds an effect from things with their own steps. About 1,100 elements play with one delay over 50 ms. `imageFromCanvas()` draws a canvas that is never shown, so a moment of an effect can be looked at without the screen.

## [2026-12-30] finding | macOS's speech recogniser fails for English with another region
`NSSpeechRecognizer()` is nil for the locale `en_US@rg=chzzzz` (English, region Switzerland), also for `en_US@rg=gbzzzz`, `de_DE` and `de_CH`; it is there for `en_US` and `en_GB` (a test program on macOS 27.2, each with `-AppleLocale`). The speech data was installed all the time; the download macOS offers changes nothing. `AppleLocale` in the app's own defaults is enough. So `hs.voicecontrol` cannot take German; speech to text into the search field would.

## [2026-12-30] finding | `hs.voicecontrol` hears but matches nothing on macOS 27.2
Five phrases spoken by `say` next to the microphone, with lists of 1, 10, 483 and 486 phrases, and four tries by the owner with their own voice: each time macOS's log shows the utterance and `DidRecognizeFinalResultsCallback`, and no callback came. So the list is not the cause. Hammerspoon had the locale `en_GB`; `en_US` was not tried, nor a program other than Hammerspoon, so whether macOS or Hammerspoon loses the match is open. The next way to try is dictation into the search field.

## [2026-12-30] decision | Voice is dictation into the search field
The owner's test and two tries here: macOS's dictation writes into the launcher's field. "Start Dictation" in Hammerspoon's own Edit menu starts it, about a second after opening, without bringing Hammerspoon to the front. So `voice.search` opens the launcher and chooses that item, and the search is the filter. The phrase recogniser, its settings `voice.seconds` and `voice.phrases` and the locale workaround are gone; none was in a release.

## [2026-12-30] done | Search by Voice runs a clear match by itself
Owner: "lets try it. we can still throw it away". Clear is strict and not the ranking's best: the only command or app with this name, or the only one with all the words. The plugin reads the field through `host.voice.text()` and the rows through `cl.getRows`, so the kernel did not change; `plugins/voice.js` and `host/services/voice.js` are all there is to remove.

## [2026-12-30] finding | Voice: what others do, and what Siri could reach
Two research agents, from web pages; nothing tried. Owner: the running by itself "is not an ideal interface"; "a voice-based interface to a list selection", which then calls a command.
- No launcher was found that documents running its own commands by voice. Voice tools share: hold a key, speak, release (no pause timer), a small display, Escape cancels. Home Assistant matches known sentences first and asks a language model only when none fits. Models choose worse from long lists, so give them 10 to 15 candidates.
- Speech to text: `yap dictate` ends on SIGINT, which suits a released key, and has no live text; `hear` has. To choose: `fm` of macOS 27 answers in a given JSON form; its terms have to be accepted first (`sudo fm license`).
- Siri runs a shortcut by its name, and "Ask for Input" may take speech there; an App Shortcut or App Intent has to be in Hammerspoon 2 itself, which has none. From macOS 27.3 an app can offer any action to Siri's new version (`@AppIntent(.tool)`, https://developer.apple.com/documentation/appintents/siri-ai-developer-preview), for now in development builds only, and that Siri knows no German.
- A URL that takes free text would let any web page run any command, so `urlhandler` must not get one.

## [2026-12-30] done | Three ways to speak to the launcher, to try them side by side
Owner: "lets explore all of this and try them all. i.e. build multiple plugins".
- `voice`: hold the key, speak, let go; the pause of 1.5 seconds and `voice.runDelay` are gone. For it the contract has a new field of a command, `released`, called when the key that ran it is let go.
- `fm`: a sentence becomes a command, picked by Apple's model on this Mac. The answer's form lists the names, so it cannot make one up. It shows its pick before it runs (`fm.askFirst`).
- Siri: `scripts/say.sh` passes a sentence to `fm.run` through `hs2`; the shortcut is the person's own.
Our own search, measured with 32 sentences (12 English, 12 German, 4 mixed, 4 that mean nothing): 4 of 28 were a clear and right match, none was wrong. People type names and speak in sentences.

## [2026-12-30] done | Send by Email
Owner's wish: files selected in Finder as attachments. It is macOS's sharing, as AirDrop is, so the plugin `airdrop` became `share` (`share.airdrop`, `share.email`); it was in no release.

## [2026-12-30] finding | Apple's model picks the right command for 23 of 28 sentences
Measured with `fm` on an M5 Pro, 225 commands and 105 apps, one run, sentences made up by us: 28 that mean a command or an app, 4 that mean nothing.
- The whole list: 23 of 28 right (English 11 of 12, German 9 of 12, mixed 3 of 4), none picked for the 4 others, 2.4 s in the median. With our own name match first, as the plugin does it, 25 of 28.
- The 12 best rows of our search: 13 of 28, 0.4 s. The search finds no German words for English names, so the right command is mostly not on the short list. The plugin gives the whole list.
- The 3 that stay wrong picked a neighbour ("heller machen" gave Toggle Dark Mode), so it shows its pick before it runs.

## [2026-12-30] finding | Dictation can stay on in Hammerspoon after its field is gone
The owner held the key and no microphone came. With the launcher open, the item in Hammerspoon's Edit menu was "Stop Dictation" before anything was started, and choosing it changed nothing; key code 176 did not start it either. The launcher took that item for a start. Now it does not, and says to open Hammerspoon again. What leaves it on is not known; a launcher that closes while dictation runs is the guess. If it comes back, `yap` in place of dictation needs no field.

## [2026-12-30] decision | Voice is parked
Owner, after trying it with their own voice: "it works kind of, but not really smoothly. Also, it sometimes lags. Toggle is always understood as taco." The plugins stay as experiments; `fm` is off at first.

## [2026-12-30] finding | Voice again: listening in two languages at once beats dictation
Owner: "research again … maybe try multiple different ways … kind of offer it more control". Measured on sound files made with `say`, no microphone: 16 English commands in an English voice and in a German voice (as an accent), 8 German ones. One run; a real voice is not tried.
- Dictation listens in one language, de_CH here. English commands come out as "Läuft" (left half) or "Merkst du Mais" (maximise). Text to command with our name match and `fm`: 24 of 40 right.
- Apple's Speech library (`SpeechAnalyzer`, `DictationTranscriber`, macOS 26) in English and German at the same time, taking the text it is surer of (`transcriptionConfidence`): the right language in 38 of 40, the right command in 32 of 40, 0.1 to 0.2 s for the listening. It needs no text field, so nothing stays on. Swift from the command line tools builds it.
- Giving `fm` both texts is worse (German 2 of 8). A list of our names (`contextualStrings`) helped 2 of 16 in the German voice and costs about 1 s.
- The transcriber gave empty texts with the preset `phrase`; `progressiveShortDictation` works.
- Siri AI: an app offers its own actions only with `@AppIntent(.tool)`, macOS 27.3, Xcode and a development signature (https://developer.apple.com/documentation/appintents/siri-ai-developer-preview). While Siri AI is on, Spotlight's icon is gone from the menu bar (owner). That Siri takes MCP servers is claimed by one blog and denied by two others.

## [2026-12-30] done | Speak a Command has its own listener
Owner, after a test in the terminal with their own voice: "Good, build it in". `lib/listen.swift` listens in all languages of `voice.languages` at once and keeps the text it is surest of; it runs only while the key is held, about 0.2 s from start to end with a sound file. It is the first compiled part: the source ships, and each Mac builds it once. Dictation in the launcher's field is gone, with its state that stayed on.

## [2026-12-30] decision | Voice moves out of the repository
Owner: "I don't want this in the productive repo yet. Let's keep this local for further development and experimentation." The plugins `voice` and `fm`, the listener and the script for Siri are now own plugins in the owner's folder. The kernel's `released` stays, since a plugin in that folder can use only the contract. Siri AI still has no German in 27.3, released on 2026-12-14 (https://www.apple.com/newsroom/2026/12/apple-expands-siri-ai-to-be-even-more-helpful-with-27-3-software-updates/).

## [2026-12-30] finding | Two commands that overlap swapped their answers
`executeCommand` read the result from one variable that all runs shared, so of two commands that ended together the first got the other's answer. It showed when a question was open and another command listened for a spoken answer. Each call has its own result now.

## [2026-12-30] finding | How a series could open in Plex
Owner: say "watch house" and Plex opens the series at its next episode. Read in the app and on the web, nothing tried against a server.
- The Plex app for the Mac (1.115) declares no URL scheme and no scripting, so nothing can hand it a title.
- Plex's web app has a page for each title: `https://app.plex.tv/desktop/#!/server/<machineIdentifier>/details?key=%2Flibrary%2Fmetadata%2F<id>`.
- Plex's own client asks a server with `includeOnDeck=1`, which should give the next episode of a series. The search is `/hubs/search?query=…`. Both need the person's token (`X-Plex-Token`).
- The client sends `/player/playback/playMedia` and `/player/mirror/details` (shows the page of a title) to other players. Which players take them today is not known.

## [2026-12-30] done | "watch House" opens Plex in the browser
Owner: "Browser on this Mac". The plugin `plex`, switched off at first: `watch ` and a title searches the person's server and opens the page of the next episode, or of the film, on app.plex.tv. The token is in the Keychain. Tested with made-up answers only; that the server gives the next episode for `includeOnDeck=1` is taken from Plex's own client. `lib/curl.js` is what qBittorrent and Plex share.

## [2026-12-30] done | Emails with an address and a subject: `share.mails`
Owner: "a shortcut … send mail to work … auto-creates an email with the attachments, and defined email address in the config, and then would maybe already add a subject". No mail plugin of its own: macOS's sharing service takes `recipients` and `subject`, so each entry of `share.mails` is a row that runs `share.email` with them.

## [2026-12-30] decision | Voice is in the repository again
Owner, after using it: "move voice control to the public repo". Two plugins stay two: `voice` listens and runs what was named, and works alone; `fm` picks a command for any other sentence, also a typed one, and is switched off at first since it needs Apple's terms accepted. They share `lib/spoken.js`. What was tried and measured is in `devdocs/voice.md`.

## [2026-12-30] finding | Apple's terms and the plugin `fm`
The owner asked to check them. Not legal advice.
- The tool's own terms (`fm license --show`, version 1.1) forbid to access Apple's models "programmatically … except as expressly permitted", and do not say what is permitted.
- The macOS licence they point to (https://www.apple.com/legal/sla/docs/macOS27.pdf, EA2005, 6E) has a list of forbidden uses of artificial intelligence, such as deceit, getting round guardrails, or training another model. It says nothing for or against scripts. Picking one of the person's own commands is not on the list.
- Apple shows this very use: the WWDC26 session 334 (https://developer.apple.com/videos/play/wwdc2026/334/) has a shell script that calls `fm respond` with a schema and moves files by the answer, and names automation as a purpose. It does not mention apps that others install.
- The usage terms (https://support.apple.com/en-us/148587) let Apple slow down or stop excessive or automated use.
- So the plugin stays as it is: off at first, each person accepts the terms, the model on the Mac only, one question for each sentence, and the pick is shown before it runs.

## [2026-12-30] decision | One kind of requirement, a first try
Owner: "commands can need services or resources … this would just generalize the needs"; "programs and services could also be the same thing, or we could just call them like requirements"; "a program cannot automatically be installed, but it can give a hint, or it can ask the user"; "services that have values"; when one is off, just start it; "Let's not cut this in stone".
- A requirement is a check and a way to put it right: a start, a question first, or only a hint. A program that a plugin requires is one with a hint.
- A value needs nothing of its own: the check is a `when` clause (`wiimSource == 'HDMI'`), the start is the command that sets it. WiiM got the context keys for it.
- It is in the core, since the core held the requirements of plugins already. The first version was a plugin `services` with a hook `beforeRun` and stood beside the programs; both are gone.
- The person says which command requires what, in `quickOpen.requires`, since the services are theirs.
- Nothing is watched in the background: a check runs before a command and while the list is open.

## [2026-12-30] decision | Context keys name their command, and `requires` lists conditions
Replaces the entry before this one, after a long talk with the owner ("I'm not sure if I like requirements"; "tailscale itself … is in charge of knowing what to do"; "I think we should support values") and two reviews, one against the code and one against VS Code's source.
- No new noun. A context key says what is true, `requires` what has to be, and the key names the command that makes it so. `cl.requirements` and `quickOpen.requirements` are gone.
- No setter on a key: in VS Code keys describe and commands act, and `wiim.source` existed. VS Code has no `requires` for a command; `precondition` and `enablement` only gate, and `runCommands` has no `when`, wait or timeout.
- Faults of the trial that the review found: a `when` check that never answered blocked the command for good; not known passed for false; the command saw the values from before; two commands could set one key against each other.
- `wiimSource` reported "Optical" where `wiim.source` takes `optical`. It has the command's words now.
- Programs stay in the plugin's own `requires` for now: that mark is there at once, and 21 plugins use it.

## [2026-12-30] decision | `requires` is a setting of each command
Owner: "why in quickOpen? … maybe it should be more "plex.watch.requires" … overwrite the requires field"; "requires is just a setting of a command". A plugin declares `requires` on a command, and `<command>.requires` in settings.json stands for it. Also weighed: `commands: { "plex.watch": { requires } }`, as `pickers` has it; VS Code's settings are flat names with dots. A setting that a plugin declares under such a name comes first. The person's context keys are `contextKeys`, beside `pickers`.

## [2026-12-30] decision | A program is a context key
Owner: "couldn't we just drop programs and just make them contexts?"; "maybe there could just be a flag" for keys that are checked at once. Replaces the plugin's `requires: { name, program, install }`. A plugin declares `ripgrepInstalled` with `instant: true` and a hint, and requires it.
- No short form `program: "rg"`: it stands for one line, `get: () => cl.host.hasProgram("rg")`, and would keep programs a special case. It can come later if it is missed.
- The earlier form is not read any more; a plugin that has it is named as a problem, with the new form (owner: "ok lets leave it out").
- Changed on purpose: `cl.executeCommand` no longer runs a command whose program is missing. No shipped plugin relied on it, and four plugins lost their own check for it.

## [2026-12-30] finding | Four models reviewed the core and `requires`
Opus, Fable, Sonnet and Haiku, each with a focus of its own; what they found was tried with scripts. The model holds, and all four advise against a named combination such as `filmSound`: the list in each command is clear, says which part failed, and keeps its order. Fixed in 0.103.0:
- A key's command that ran something waiting for the same key started again for ever, and three presses made three tries.
- The command that changes a key ran without its own conditions. It meets them now, which is most of what a combination would have given.
- An instant key kept an old value for a command run by a key; an earlier condition could change back during the wait; a late answer replaced a newer one.
- The useful message was replaced by "did not work"; `!key` gave the hint for the opposite; `a && b` and `key == true` were only checked.
- Mistakes that nobody saw: a promise under `instant`, one key in two plugins, wrong types, a global key's `when` with a check, `quickOpen.requires`.
Left: a wait cannot be cancelled; the arguments are asked for before the conditions are met; a WiiM source cannot be set with two speakers and no `wiim.defaultSpeaker`.

## [2026-12-30] finding | What the four say about the whole tool
- Agreed: the model is one, and everything being a command with an id is its strength; breadth has outrun proof, so use it before adding more; names first and the language model last is right for voice; remove the Siri route, the only feature that needs `hs2`.
- Voice has a matcher of its own (`lib/spoken.js`) and hears fewer rows than typing finds: only commands, apps and `share.mails`. A log of what was heard and picked comes before any more tuning.
- Fixed: rows listed outside the launcher did not wait for slow context keys, so voice heard "Connect" and not "Disconnect" while Tailscale was on.
- Ideas: `kernel.js` in several files; a command id for each link and shell command of the person, so that keys, voice and `requires` treat them alike.

## [2026-12-30] finding | Is voice another matcher and ranker?
Owner's question. Half: a ranker orders rows for a person to pick from; voice runs one unseen, so it needs a judge that is certain or silent. Opus ran the sentences of the voice tests (`spoken.js` was tuned on them): the right row alone in 29 of 29 with `spoken.js`, 6 with `match.js`, and 11 with the small words removed, where it was first in 24. Run at once, "open printer" would have opened a private window.
- The language model needs no new contract: `fm.run` takes a text, so the first list can offer it when nothing matches, and it runs on return.
- What can be shared: the rows and the small words. When nothing is certain, the search could open without the small words (about 7 lines).
- The question with yes, continue or stop belongs to `voice.js`, not `fm.js` (about 35 lines move); the two plugins call each other now.

## [2026-12-30] finding | A short list from Apple's model is not better than one pick
Owner's idea: the model returns a selection when it is not sure. Measured with `fm`: 32 English sentences that mean a command (12 old, 20 new and freely worded) and 8 that mean nothing, 225 commands and 105 apps, one run.

| Asked for | Right one first | Among three | Nothing for nonsense |
| --- | --- | --- | --- |
| One pick, as now | 19 of 32 | | 7 of 8 |
| A list of up to three, in a fixed form | 15 | 21 | 0 |
| Up to three names as plain text | 20 | 22 | 7 |

- The list fills itself with poor rows, also for nonsense. As plain text the model mostly gives one name, and 4 times one that does not exist.
- Of the 20 freely worded sentences one pick got 8: "be quiet", "skip this song" or "celebrate" say more than the model finds in a command's name.
- Alone, plain text took 1.1 s and the fixed forms 2.5 to 3.2 s; with two at a time all took 3 to 5 s.
- Agreed with the owner how to see voice: input, preparing the text, matchers that each give a list, the decision to run or to show, the answer. The strict name match gives a list of none or one. The model gets the sentence as it was said.

## [2026-12-30] decision | From a sentence to what runs, in steps that can be exchanged
Owner: "restructure the whole thing like this … then we have a clear process or flow … each step could be plugged"; "each ranker or matcher could have like a pre-processing"; and the pick from a list is input again, by keyboard, voice or what comes later.
- A matcher is a command that returns rows, and `voice.matchers` has their order. So no new field for plugins. It replaces `voice.command`.
- The question with yes, continue or stop moved from `fm.js` to `lib/sentence.js`; `fm` and `voice` no longer call each other. The commands `voice.act`, `voice.next`, `voice.answer` and `voice.stop` are gone.
- New: a number picks a row of any list that opened after speech, by `quickOpen.accept` with `index`.
- The typed side stays as it is: one matcher of the kernel and an exchangeable ranker.

## [2026-12-30] finding | Spoken numbers, and the search without small words
- Numbers from one to six, "number two" and "the second one", with three voices of `say` as sound files: 44 of 45 were heard as the right row, one was not heard, and none picked a wrong row. A real voice is not tested.
- The search with a whole sentence had the right row first in 8 of 29 cases, and in 24 with `withoutSmall`; in 16 cases that were not used for tuning, 4 and 14. It leaves out more words than the match for a name ("put", "this", "open" at any place), since a person looks at the list.

## [2026-12-30] finding | "Close Spotify" was about to quit the app in front
Owner: "it doesn't tell in this command which app". The model picks a command only, and Quit without an app takes the one in front. Now the app is found in the sentence and given to the command, by name without the model where the rest is a command's title or another name of it. Any row for an app shows which one, also when it is the one in front.

## [2026-12-30] finding | "Screen" opened Screen Sharing
Owner: "screen just goes to screen sharing". An app came first whenever only one app fitted, however many commands fitted too. Without "open" a command now competes when it has the word in its title, and not when only its category has it, as in "VS Code: New Terminal".

## [2026-12-30] decision | A word such as "project" says which list is meant
Owner: "if I say project command layer, it's kind of like a list as a hint"; "naturally I would say CommandLayer project or Spotify app or Reddit tab".
- `voice.lists` maps such a word to a source, beside `voice.prefixes`. So no new field for plugins, and the typed search stays as it is, where the prefix does this.
- Names are compared in pieces, without spaces, dots and capitals: "command layer" is `CommandLayer.spoon2`.
- With the word, one row runs and several are shown. Without it, only a whole name runs.
- Files stay out ("I think it's too much"). Snippets cannot be said: Raycast keeps them and gives no list.
- Tried on the real names (20 projects, 23 folders): the sentences of the owner find their rows. "Wiki project" and "toolkit" do not, since the list of projects has only VS Code's recent folders and those of zoxide.

## [2026-12-30] done | Projects from folders that the person names
`projects.folders` adds the git repositories in a folder, one level down, after those of VS Code and zoxide, so "wiki project" finds a repository not opened for a while (owner: "Yes, added").

## [2026-12-30] done | Lists of the person's own, from command lines
Owner: "bash commands that return lists". `shell.lists` in the Shell plugin; each printed line is a row. One command, `shell.pickFromList`, asks for the list and then for the row, so keys, favorites and voice work with it and the core needed no change: a plugin is loaded before the settings are resolved, so it cannot declare one list for each entry. Paths have no form of their own, as `ls -d` gives them.

## [2026-12-31] finding | A list of our own can sit on the Hammerspoon Chooser
Asked by the owner: a chooser that can look like VS Code, Raycast, Alfred or Spotlight by configuration. This corrects "a list of our own needs a web view" (2026-12-29).
The chooser keeps the search field, the keys, the glass and the shadow. Its row text and selection are made clear, `visibleRows` is 1, and `textSize` is set so that this one row is as high as our list. A canvas over it draws the rows.
Tried in 2.0.1 on six rows, one run in glass and one in a dark colour: `chooser.show()` 9 and 6 ms, the canvas 3 to 4 ms, an arrow key until the new rows are handed over 8 to 9 ms (31 ms for the first). When the screen has drawn is not measured. The app in front stayed in front.
One layout function and a list of layers drew four looks from the same rows: separators, headings, matched letters, keys, a footer and a detail pane, in 27 to 42 canvas elements.
Limits seen: canvas text does not adapt to what is behind the glass, as the chooser's own does; `imageFromCanvas` draws a grey veil when an app icon is in it, the screen does not.
Not tried: typing, a change of height while typing, clicks, scrolling (`hs.canvas` reports no scroll wheel), an input method, VoiceOver, lists longer than the panel. The prototype is in `tmp/richchooser/`, untracked.

## [2026-12-31] decision | A plugin can stand in `init.js`
`config: { plugins: [mine] }` takes declarations or `(cl) => declaration`, after the files (0.108.0). Someone who scripts Hammerspoon writes the first command where the other code is, and `run` reaches what `init.js` has loaded. The kernel did not change. Settings and keys stay in their files, since the settings window writes those and never `init.js`.
Kept with it: "command" stays VS Code's word, though Hammerspoon calls the same thing an action of a Spoon; the documentation says so. Of other Spoons only the actions are listed: a method does not say which values it needs, and a setting does not say what it takes.

## [2026-12-31] done | The Spoon KeyPanel draws the key panel and the key guide
Owner: "tell the Command layer to start using the key panel". `host/keypanel.js` is now an adapter of about 100 lines; drawing, keys and places come from KeyPanel 0.2.0 (0.109.0).
- Copied to `lib/keypanel/` by `tools/copy-spoon.js`, which notes version and commit in `source.json`. A Spoon cannot load the files of another, and nobody should install two for one launcher.
- `quickOpen.style` becomes a look; the width of the border is a layer of ours, as the Spoon draws 1 point.
- New for a person: a pick that closes the panel runs when the key is let go, so a held key does not type into the app in front; a soft shadow; sharper symbols.
- Escape stays with the launcher, which holds it as a hotkey while it is open: KeyPanel 0.3.0 has `escape: false` for that (0.109.1).

## [2026-12-31] revisit | KeyPanel and ScreenEffects are loaded, not shipped
Owner: "I think we should use the online spoon because this is kind of just like an extension … we don't want to ship this as itself." This reverses the copy of this morning (0.110.0).
- The person loads the Spoon in `init.js`; the launcher downloads nothing. A presenter can say `isAvailable()`, asked before each list, so the order of the lines in `init.js` does not matter.
- `plugins/effects.js` and `host/services/effects.js` are gone: a loaded Spoon's actions are listed anyway. Lost with it: icons, other words ("party") and the question for the emoji; given as feedback to ScreenEffects.
- When a Spoon is enough: it offers actions only. A list, a prefix, a question or a state still needs a plugin, but a thin one that calls the Spoon.

## [2026-12-31] decision | An action of a Spoon can bring an icon and other words
Owner: "yes i think we should build icon, keywords". A binding of a Spoon may have `icon` and `keywords` beside Hammerspoon's `message` (0.111.0). The words stand with the Spoon, as its author knows them; a list of them here would be the plugin we just removed. Hammerspoon 2.0.1 ignores other fields of a binding (read in `hs.spoons.js`). The kernel did not change, only the plugin Other Spoons.
`spoons.methods` fills `${query}` inside objects too, so a method that takes options, such as `play("emoji", { text })`, can ask for its text.

## [2026-12-31] decision | A Spoon can bring a plugin in `commandLayer`
Owner: "separate what they do … from how they are used for the command layer", and "yes, start building it". A loaded Spoon with a field `commandLayer` gives the launcher a plugin, in the form of a file in `plugins/` (0.112.0). The core of the Spoon does not know the launcher.
Everything adds up and nothing replaces: `bindings` stay rows beside it, and a name used twice is a problem shown. Rejected: a Spoon that replaces a shipped plugin of the same name, since loading a Spoon would then change the launcher without a word.

## [2026-12-31] finding | What the first Spoon with a plugin needs
WiiM's plugin, rewritten to call the WiiM Spoon, passes the 11 tests of `plugins/wiim.js` (a draft, not in this repository). It needs `lib/panel.js`, which a Spoon cannot reach: a loaded Spoon does not know its folder. Proposed to the owner: `cl.panel`.

## [2026-12-31] decision | A Spoon's simple properties are settings
Owner: "it would maybe make sense to have the settings thing, or let's try it". Texts, numbers and switches among the properties of a loaded Spoon are settings `spoons.<Spoon>.<property>` (0.113.0). `config` of `hs.spoons.use()` sets the same properties, so this is no new concept. The value a Spoon had is kept and given back when the setting goes.
Mistakes at the start are now shown when `init.js` has run: a setting of a Spoon that is loaded further down was "not a setting" until then.

## [2026-12-31] decision | A plugin describes its panel in the field `panel`
Owner: "yes as a field", after asking whether a panel could be "part of a property". It replaces the proposed `cl.panel`, which was never built. The kernel builds it with `lib/panel.js` (0.114.0). `palette` in an `each` makes its items commands that ask for the entry: Displays and WiiM had each written that by hand. `cl.invalidate()` without a name draws all of a plugin's lists again.
States, Displays, Keep Awake, qBittorrent and WiiM describe their panels so now, with 45 lines less. `lib/panel.js` can still be called, for a plugin that changes what comes out.

## [2026-12-31] finding | WiiM's document has the wrong numbers for the repeat
Found by the WiiM session on a WiiM Pro Plus: it takes 0 as Repeat All and 4 as Off, the numbers it also answers. The document says 0 for Off and -1 for All, so Off in `plugins/wiim.js` turned on Repeat All. Fixed in 0.114.1.

## [2026-12-31] done | WiiM comes from its Spoon
Owner: "yes switch wiim". The Spoon WiiM 0.3.0 brings the plugin in `commandLayer`, with the same command ids and settings, so `plugins/wiim.js`, its tests and `host/services/network.js` are gone (0.115.0). Without the Spoon, a setting such as `wiim.defaultSpeaker` is shown as "not a setting": to name in the next release's notes.

## [2026-12-31] done | Voice listens through the Spoon VoiceInput
Owner: "now do the same for voice". The Spoon holds the listener, its display, escape, the pause and the longest time; `host/services/voice.js` and `lib/listen.swift` are gone (0.116.0). The plugin `voice` stays here and has no `commandLayer` in the Spoon: what a sentence means needs our commands, lists and ranking, and VoiceInput is of use without them. It calls the Spoon with `cl.host.spoons.call`, and requires it (`voiceInputLoaded`).
The Spoon builds its own program, into `~/Library/Caches/VoiceInput`. The old one in `~/Library/Caches/CommandLayer` is not used any more.

## [2026-12-31] finding | Most plugins have no core that could be a Spoon
Of 83 plugins, 25 are parts of the launcher, 53 pass on to a tool or to Hammerspoon, and 5 have some core of their own. The inventory and the ways forward are in `devdocs/plugin-inventory.md`.

## [2026-12-31] decision | The part that is of use alone knows no `cl`
Owner: "Should we generally try to work without CL? As good as possible", and "yes, write it". `cl` is for the launcher: rows, questions, settings, other commands. What does the work and would be of use on a hotkey is written without it, in new plugins and in old ones when they change; no plugin is rewritten for it. The shipped plugins keep `cl.host` in place of `hs`, for the tests. In `docs/plugins.md`, "From a plugin to a Spoon", with an example that a test runs.

## [2026-12-31] decision | The media stack becomes a Spoon
Owner: "I really think I want 'arr' spoon that holds like plex, qubit, torrent, radar, sonar, etc. Like the whole stack". It is built in Spoons2. The plugins plex, qbittorrent, radarr and sonarr stay here until it is ready, and are removed then, as with WiiM.

## [2026-12-31] finding | Raycast's extensions, and what would make sense here
Owner: "scan raycast extension and mirror them if designed well", for Spoons and plugins; and "plugins in general just kind of like provide a bridge to integrate perfectly capable external tools to our launcher". So: a capable tool exists, then a plugin; the capability is missing, then a Spoon.
Read: the 1,600 entries that the store's own list gave first, with their downloads, and the code of the candidates (`raycast/extensions`, MIT). About 13 of the 50 most used are covered here already. Most of the others are clients of an online service with an account, AI chats, or searches of one website, which a quicklink does.
- Bridges: Zotero (9k; reads a copy of the database, finds by citation key), Docker (58k; containers by state, start, stop, restart, remove), Obsidian (197k; open, append to the daily note), ports (70k; which process holds a port), the latest download (94k; open, copy, show, move).
- Spoons: text from the screen (70k; `screencapture -i` and `hs.ocr`), timers (136k), keyboard lock (90k).
- To take over from the keyboard lock: it ends at a set time in any case, when its program hangs, and when the display changes. Not to take over from timers: a shell process and a file for each timer; `hs.timer` and the end time are enough, as in `plugins/keepawake.js`.
- Not: `speedtest` (`networkQuality` was not wanted), video downloads (`yt-dlp` is noted already).

## [2026-12-31] decision | A Spoon may bring several plugins
Owner, in the session that builds the Spoon MediaStack, on "Command Layer accepts a list of plugins from one Spoon": "yes. we can still iterate and change". `commandLayer` takes a list, so that plex, qbittorrent, radarr and sonarr keep their names, ids and settings in one Spoon. One declaration or function works as before.

## [2026-12-31] done | Plex, qBittorrent, Radarr and Sonarr come from the Spoon MediaStack
Owner: "yes switch". The four plugins, `lib/arr.js`, `lib/curl.js` and `lib/keychain.js` are gone (0.118.0). Names, ids and settings are the same; the keys have to be entered again, as `hs.keychain` does not see what `security` stored. To name in the next release's notes, with WiiM and VoiceInput: these need their Spoon now.
Tried before in a copy with made-up servers on localhost: the lists, "watch house", a search with "é", and a pause.

## [2026-12-31] done | ChatGPT, dictation, downloads, ports, and changes to a text
Owner: "yes, build the first round. but for now only the plugins". New plugins `chatgpt` and `text`; new in `voice` (`voice.dictate`), `files` (`downloads `, Copy, Move to…, Open Latest Download) and `processes` (`ports `). 0.119.0.
- ChatGPT: `https://chatgpt.com/?q=` is not documented by OpenAI. Reports differ on whether it sends the question at once. Not tried with an account.
- JSON goes through `jq`, which macOS brings: `JSON.parse` rounds long numbers and puts keys such as "10" first.
- Downloads are ordered by `kMDItemDateAdded`; a file's own date can be that of the server.
- `text` reads the copied text through the context key `clipboard`, so a private copy such as a password is never shown.

## [2026-12-31] decision | Secret settings are in the Keychain
Owner agreed to this extension of the contract, for plugins that use an online account with a token a person makes once. Sign-in by OAuth stays out. A setting with `secret: true` gets the commands `<plugin>.set<Key>` and `<plugin>.remove<Key>`, and its plugin reads it with `cl.secrets.get(key)`.
- Names: `secrets.get` is that of VS Code's `SecretStorage` (`context.secrets`), a promise of the text or `undefined`; the host's `keys` and `delete` are too. Without `store`, `delete` and `onDidChange` for plugins, as no plugin writes one yet. The mark `secret` is ours: VS Code has none in `configuration`, and its extensions each write the command that asks.
- The commands come from the kernel, so that no plugin handles what is typed. The settings window asks the host directly, as the commands of a plugin that is off are not there.
- Not a context key: a condition in `requires` waits 30 seconds, and a person may need longer to make a token.
- JavaScript's message for a file that does not parse quotes the text it stopped at. For `settings.json` that text is left out, as it can be a token without quotes.

## [2026-12-31] done | Todoist
New plugin `todoist`, off at first, with a token in the secret setting `todoist.token`. It uses Todoist's API v1 (`https://api.todoist.com/api/v1`), which replaced REST v2 and Sync v9. Tested with made-up answers only, and curl's reading of its input against a server on this Mac. Not tried with an account.
- Read in the documentation: `GET /tasks/filter` with `today | overdue`, `GET /projects`, `POST /tasks/{id}/close`, `POST /tasks/quick`. A task has no address of its own in the answer; `https://app.todoist.com/app/task/<id>` and `todoist://task?id=<id>` are documented.
- The list is read at each opening and not kept, so that it is never old. It takes two requests at the same time, one for the names of the projects.
- `lib/account.js` has what a service with a token needs: the header, a time limit of 15 seconds, and the texts for no token, a refused one and no connection. curl does not read `~/.curlrc`, as that could write a request with the token to a file.

## [2026-12-31] done | Notion
New plugin `notion`, off at first and read only, with a token in the secret setting `notion.token`. It uses `POST /v1/search` of Notion's API, version 2026-12-01, the latest one. Tested with made-up answers only; not tried with an account.
- Since version 2025-09-03 the search gives data sources in place of databases. One with several tables gives a row for each; all are shown as "Database".
- The page on data sources names no `url`, and the definition of the search does. A result without one is left out. To check with an account.
- The app opens with `notion://` in place of `https://`. Notion does not document it, so the browser is the default.
- It asks 0.4 seconds after the last key, as Notion allows 180 requests a minute.

## [2026-12-31] done | Docker's containers
New plugin `docker`. All of it is the `docker` command, so it does not matter which app runs Docker.
- Docker did not run on this Mac while it was built, and starting it was not allowed. The message for that case is the real one. The rows and the actions are tested only against made-up output in the form that `docker ps --format json` documents.
- Its commands are on a row only: in the first list, Stop and Restart would stand beside those of the Mac, also for the voice.
- `docker rm` runs without `--force`, so a container that was started meanwhile is refused.

## [2026-12-31] done | Obsidian's notes
New plugin `obsidian`. The links are those of https://obsidian.md/help/uri, read that day: `open`, `new`, and `daily`, which takes `append` and `content` as `new` does. All that was asked for works without a plugin from Obsidian's community; `daily` needs the core plugin Daily notes. No link was opened while it was built.
- The list comes from `find`, not from Spotlight, which can leave a folder out.
- A note has the kind `file`, so it has the file actions, and `obsidianNote` offers "Open in Obsidian" on a note in any list.
- The source names no `kinds`: a question for any file would list every note as well.
- A vault is named by its id from `obsidian.json`, as two vaults can have one name.

## [2026-12-31] done | The Zotero library
New plugin `zotero`, over the local API of Zotero (tried with version 11). It only sends GET requests.
- Zotero searches, once for each key typed; the calls took about 0.1 seconds. The whole library at once took a second.
- `qmode=titleCreatorYear` finds a citation key too, as tried here. The key is the field `citationKey`; before Zotero had it, Better BibTeX wrote it into Extra, and both are read.
- `itemType` takes one exclusion only, so notes are left out and a PDF without an item stays. That one has no reference.
- The API gives a reference as HTML. macOS's `textutil` makes the text, and the number that some styles put first is taken off.
- Group libraries are left out: each has an address of its own.

## [2026-12-31] done | Images through sips
New plugin `sips`, shown as Images: resize, convert and rotate what is selected in Finder.
- sips writes over a file that is there, so the plugin looks for a free name first: `photo 1280px.jpg`, then `photo 1280px 2.jpg`.
- It ends with code 0 when it cannot find the picture. Only the new file proves that it worked.
- It reads WebP and cannot write it; a conversion works.
- It keeps the orientation that a phone writes into a photo, in all four formats, so the picture is shown upright as before. Tried with a made-up picture with orientation 6.

## [2026-12-31] done | Apple Notes by title, and new notes
New plugin `notes`, prefix `notes `. The example in `docs/plugins.md` had that name and prefix, so it is now `journal`.
- Quick with many notes: one question to Notes for each property of all notes (id, title, date), not one for each note. The list is kept in memory, shown at once and read again behind it.
- The script is JavaScript for Automation. Its own work for 5,000 made-up notes took 2 ms; the usual loop in AppleScript took 3 seconds. How long Notes itself takes to answer is not measured, as that needs the owner's notes.
- The script never names `body` or `plaintext`, so the text of a note is never read, locked or not.
- Not known without trying: whether Notes gives the notes in Recently Deleted too.

## [2026-12-31] done | Gemini and Perplexity
New plugins `gemini` and `perplexity`. What they share with `chatgpt` is `askInBrowser` in `lib/ask.js`; `chatgpt` does the same as before.
- Perplexity: `https://www.perplexity.ai/search?q=` is what guides for browsers name. Perplexity does not document it. Not tried.
- Gemini: Google documents no such address, and a report in its developer forum of November 2026 says that a question is not carried over. Browser extensions add `?q=` themselves. So the question is copied and the page opened.

## [2026-12-31] decision | No Dia
Owner: "ok no dia integration". The browsers stay as they were.

## [2026-12-31] done | Linear, Slack and video downloads
New plugins `linear` and `slack`, off at first and read only, with a token in a secret setting; and `ytdlp`. Tested with made-up answers only. Both services were asked once with a made-up token, to see how they refuse it: Linear with 401 and a list of errors, Slack with 200 and `ok: false`.
- `lib/account.js` got `scheme` (Linear takes a personal key without `Bearer`) and `mistakeOf`, for a service that answers 200 when something is wrong.
- Linear: `searchIssues`, as `issueSearch` is deprecated; thirty searches a minute. No address of the desktop app is documented, so an issue opens by its web address.
- Slack: `search.messages` is a legacy method. Its successor `assistant.search.context` is for apps that use AI features and needs a permission for each kind of conversation, so it is not used. Slack counts an app that a person makes for their own workspace as internal, so the lower limits for apps outside its marketplace do not apply.
- `slack search ` is a list of its own, so that a name typed to go to a channel is not sent as a search.
- `ytdlp` runs in the terminal: it shows the progress and the mistakes, and can be stopped there, with nothing to build. A person's own configuration of yt-dlp applies.
- The README had "Text" twice since the merge of 0.120.0.

## [2026-12-31] done | Files, text codes, disks and Large Type
Quick Look, Rename…, Compress and New Folder… in `files`; plain text, Markdown, Base64, web addresses, hashes and UUIDs in `text`; Eject… in `system`; the new plugin `largetype`. The commands for files and text were tested with macOS's own programs on made-up files. Quick Look, ejecting, pandoc and Large Type were not run for real.
- Quick Look is `qlmanage -p`, which macOS describes as a tool for debugging. Hammerspoon 2 has no call for the panel.
- Compress uses `zip` and not `ditto`, as `ditto -k` takes one source only. `zip` leaves out Finder tags and other extended attributes.
- Rename leaves an existing file alone (`mv -n`), except when only capital letters change: then macOS says that the name is taken, by the same file.
- Ejecting uses `diskutil`, as `hs.fs.ejectVolume` gives no reason when a disk stays.
- "Paste as Markdown" reads the formatted copy only when the context key `clipboard` is set, so never a private one.

## [2026-12-31] decision | One list of what could be built next
Owner: "maybe we should have a roadmap with planned plugins and spoons". Plugins are at the top of the ideas in `ROADMAP.md` here, Spoons in the one of Spoons2. An idea becomes an item once the owner picks it.

## [2026-12-31] done | The Spoons of Spoons2 are tested with the real launcher
`tests/spoons2.test.js` loads every Spoon of Spoons2 into the real kernel: what they bring gives no problem, each of their lists opens, an action runs, `timer 4 min tea` starts a timer, and the methods that the launcher calls by name are there. Hammerspoon itself is replaced by something that does nothing. The folder is beside this repository or named by `SPOONS2`; without it the test is skipped and says so. GitHub's check fetches Spoons2 for it.

## [2026-12-31] decision | A Spoon does not state the launcher version it needs, for now
Proposed: a field for the lowest version. Owner: "for now no safety checks", but yes to tests with the real launcher.

## [2026-12-31] done | RichChooser draws the launcher's list
Owner: "Start using richChooser, also include it in the settings". A presenter `richChooser` (`host/richchooser.js`) and a plugin `richchooser` with `look`, `width` and `textSize`. `quickOpen.presenter` chooses it; the Hammerspoon Chooser stays the default and draws when the Spoon is not loaded.
- The contract did not change. The kernel now asks the presenter of `quickOpen.presenter` too whether it can draw, as it did for that of a list.
- The Spoon has one hint for as long as it is open, so each level opens a new list. A step takes 16 to 29 ms, measured in the app.
- The Spoon is loaded, not copied into this repository, as with KeyPanel.
- It writes "failed to enable hotkey: tab" to the console at each opening when the launcher has that key itself. Nothing is lost by it; told to the Spoon's session.

## [2026-12-31] decision | Several rows at once and passing on a result stay ideas
Owner: "we dont implement several rows or passing results yet. but keep them as ideas". They are in `ROADMAP.md`, Ideas.

## [2026-12-31] decision | A theme for VS Code gives the list its colours
Owner: "this would allow to select a theme which just sets the according settings. I think this would be the main way of people using it".
- `richchooser.theme` and `richchooser.lightTheme` name a theme; RichChooser 0.20 reads it. Its colours are not written into `quickOpen.style`: as in VS Code the theme is one setting, and one's own colours go over it. So a theme can be changed or taken away without leftovers.
- `look` stays, for sizes and layout.
- The preview beside the list takes the list's background, and its text is light or dark after that, not after macOS.
- Listing the 19 themes of VS Code takes 27 ms when the launcher loads, and a theme is read once, about 12 ms.
- Only the list has the theme. The tiles of KeyPanel cannot take one yet.

## [2026-12-31] revisit | A preview of the look in the settings window
Owner: "I once said I want this removed, but I really think we should have like … a settings preview, only for the appearance". The sketch that was removed on 2026-12-29 was a copy of the launcher in HTML. This one is a picture that the presenter draws itself (`picture(style, appearance)`), so there is nothing to keep alike.
- It is a part of a presenter, not of every plugin. Owner: "I think only for the appearance, but maybe it would be simple and powerful for others as well". Most settings have nothing to show; a tile panel can have a picture later in the same way. A general one waits for a second plugin that needs it.
- RichChooser has the picture since 0.21, made in under 0.2 seconds with a theme. Its title, bar and actions are left out, as the launcher has none; the Hammerspoon Chooser cannot be drawn without opening it, so it has none.

## [2026-12-31] finding | What made the settings window slow after a change
Owner: "The theme preview is really buggy … it's slow". Measured in the app: a load of the launcher takes 45 ms and the drawing of the picture 25 ms, but the window waited for macOS to say that the file changed, then 0.3 seconds more, with its controls locked; and the PNG at full size took 145 to 175 ms.
- After a change in the window the files are loaded at once. A change made in an editor still waits, as an editor can write more than once.
- The picture has 0.6 of its size, about 57 ms.
- The real list cannot be in the window: `hs.ui` puts only a web page there. It could only lie beside or over it as a window of its own.

## [2026-12-31] done | KeyPanel draws the border itself
Owner, through the session of KeyPanel: "tell command layer to do it", "i mean regarding the border". KeyPanel has `borderWidth` in a look since 0.4.0, so our own copy of its layer `panel` and the list of its other layers are gone. The line is now on the edge of the panel, half of it outside, so the panel looks half the border's width larger on each side.

## [2026-12-31] decision | Text from the screen comes from the Spoon TextCapture
Owner, through the session of Spoons2: "Use TextCapture", "Maybe just tell the command layer agent that to build the plugin". It replaces our Spoon ScreenText, which leaves Spoons2. The plugin `textcapture` has one command that calls the Spoon. The Spoon shows by itself whether text was copied.
- It reads no picture files, whole screens or QR codes, as ScreenText did. Not built again here; the owner knows.
- Its action is in `spoons.skip`, as the command has a title and search words that the Spoon's action lacks.

## [2026-12-31] decision | The picture of the list is beside the settings
Owner: "The appearance preview kind of scrolls with it, and this is not really nice behavior", "Maybe we should just open a preview next to it". It has a column of its own, and a place above the settings in a window narrower than 1040 points. The window opens 1240 points wide.
The entry of `richchooser.theme` for no theme is called "Default": the owner found "The look's own colours" weird.

## [2026-12-31] decision | The descriptions of the looks name no product
Owner, asked whether they may say "like Raycast": "Without names". The settings say what each look is like in plain words. The same holds for the layouts, if looks become layouts.

## [2026-12-31] decision | Headings while typing, and keybindings drawn as keys
Owner: "add headings while typing and the keybindings on the right -> check if it is expensive. and make this configureabel. since if someone is on a slow computer we dont want it".
- Headings while typing need the used rows together, so they are there with `ranking.whenTyped` `first`, as in VS Code, and `ranking.sections` switches them off. With `bonus` the used rows are among the others.
- `quickOpen.showKeybindings` switches the keys off. A presenter with `drawsKeys` gets them in `keybinding`; for the others they stay in the description.
- Measured on an M5 Pro with RichChooser 0.21.3, a list of 40 rows drawn into a picture, median of 9: standard 7 ms, with headings 7, with keys 9. plain 2, 2, 2. vivid 5, 6, 8. large 7, 7, 9. compact 8, 8, 12. A theme changes nothing in it, and takes 11 to 14 ms once after a load.

## [2026-12-31] decision | The list has a layout and a theme, not a look
Owner: "I think we shouldn't have like look theme. Maybe they should be kind of the same thing, or it should be theme and layout", and "Yes, split it" (in the session of RichChooser). `richchooser.look` becomes `richchooser.layout`: sizes and what a row shows, without colours. `richchooser.theme` has all colours, and `Amber` is its default, so no entry stands for no theme. `vivid` is now `spacious` with Violet. No release had `richchooser.look`, so nothing reads it any more. It needs RichChooser 0.22; with an older one the launcher draws the list itself.

## [2026-12-31] decision | "What it does" in the README is the idea, and the full list is folded
Owner: "what it does would be more meta level", with "a collapsible details panel that shows more", "maybe even be exhaustive", by topic as on the page awesome-hammerspoon. Each plugin has one short line that leads to the reference. A test compares the list with the reference, so a new plugin needs a line in `README.md`.
Above it the topics stay in sight, each with a few words (owner: "keep a similar list as we had before, just not as detailed").

## [2026-12-31] decision | RichChooser belongs to the installation, and is used once it is loaded
Owner: "the rich chooser should be kind of a dependency or requirement. I mean, yes, it works without, but put it in install and say that it just looks much better". `quickOpen.presenter` is now `richChooser` by default, set by its plugin; without the Spoon the launcher draws its own list. The README has a section Why, and names the other Spoons folded in "What it does".

## [2026-12-31] decision | Tiles only for the media controls and key sequences, with the theme of the list
Owner: "reduce it to the things that are useful. Yes, apply the theming". Home and the window controls are lists with a search field; the settings can turn any list of commands into tiles. The plugin Key Guide is gone. A key sequence keeps the tiles, as a list with a search field takes the next key as text. The tiles have the theme of RichChooser's settings, so there is one setting for both. This needs KeyPanel 0.5.

## [2026-12-31] done | The GIF of the README shows RichChooser as it comes
Owner: "since we now also in the README recommend a rich chooser, we should also show it in the screenshot, which is the default one". Layout standard, theme Amber. `spoon.picture()` of RichChooser draws each frame into a file, so nothing opens and nothing private can be in it.
The rows of `>` and `?` come from the kernel on the fake host of the tests, with default settings, a short made-up history and two keybindings. Files, projects and sums are made up. The tiles are left out, as the installation does not name KeyPanel.

## [2026-12-31] decision | The README is in bullets, and what explains is folded
Owner: "I still think the README has too much text". In sight are four bullets for What it does and four for Make it yours, which now names the themes. Folded are how it dispatches, the detailed list, the Spoons and Under the hood. "Who it is for" is one sentence in Why. From 1,191 to 713 words in sight.

## [2026-12-31] decision | The display of Voice has the theme of the list
Owner: "Yes, pass the theme". `themeOf` in `host/richchooser.js` gives the theme for another Spoon that draws, with the colours of `quickOpen.style`; the tiles and VoiceInput both take it. VoiceInput before 0.2 throws for the option, and for a theme that is not there, so the plugin then listens without one.

## [2026-12-31] done | A review of the README and the documentation
Owner: "It should really be cohesive, coherent, sharp to the point, not redundant". All pages were read, and each setting, command and file that they name was checked against the code.
- Wrong: `PRIOR_ART.md` said that fzf-for-js is the only code of others, though jsonc-parser is in `lib/` too. `design.md` said that there is no second presenter, no settings window and no presenter for one picker. `configuration.md` said that Hammerspoon's chooser draws all lists. Three of its sections were not in its contents; a test compares them now.
- Missing: windows, and the permissions that the Spoons need.
- Doubled: the keys and what a command is stood in the README and in "Using the launcher"; the credits in the README and in `PRIOR_ART.md`.
- "Using the launcher" has contents in four groups, and its sections follow them. "Writing a plugin" begins with the coding agent.

## [2026-12-31] decision | One theme for whoever draws
Owner, through the session of Spoons2: "come up with a generic solution, and then let's migrate our tools onto this generic solution". The theme hung on the presenter `richChooser`, and the tiles and Voice each collected it by hand. Now a plugin declares `theme`, the kernel puts the colours of `quickOpen.style` over it, and gives the result to every presenter (`view.theme`) and every plugin (`cl.theme()`). The list, the tiles, Voice and the picture in the settings have this one value.
- It is a theme that the Spoons resolve, not finished colours: they share the code for it, and light or dark is known only when something opens.
- A theme that a person added to RichChooser goes along as an object, also when it names another one of theirs; that one was lost before.
- Voice tries again without the theme only when the mistake is about the theme, and shows it as a problem. Before it did so for any mistake, silently.
- The settings keep their names `richchooser.theme` and `richchooser.lightTheme`.

## [2026-12-31] decision | The text for coding agents is an overview
Owner: "Yes, split it". `llms.txt` was the whole documentation, about 32,000 words. It is now a list of the pages, with what each is for and its length. It links the files on GitHub, so nothing is there twice and their links to each other work.

## [2026-12-31] finding | A light theme on a dark Mac had white symbols on white
The launcher gave RichChooser a symbol as an image, which macOS colours for its own light or dark mode. It now gives the symbol's name, as the tiles did already, and the Spoon colours it like the text. Icons from a font (Codicons) still follow macOS and not the theme.

## [2026-12-31] finding | Four models reviewed the README
Corrected: the place of `init.js`, the start page, the plugins that are off at first, that the keys count while the launcher is open, that voice needs a Spoon, and "most" plugins with fewer than 100 lines (55 of 95). Two said the launcher's key needs Accessibility, as `docs/using.md` did. It is an `hs.hotkey`, for which Hammerspoon's API names no permission, so that page was wrong. Not tried on a Mac without the permission.

## [2026-12-31] decision | The actions of a row are a small panel over the list
Owner, on the picture of the actions: "It should open a small Command K field", with the search field at the bottom. This replaces the older wish for a step into a list. The view of the actions carries the view they belong to in `over`, and RichChooser 0.23 opens a chooser over another one. Search, order and picks stay in the kernel, so nothing else changed.
- RichChooser's own menu of actions was not used: it has no search field, and a file has 19 actions.
- The actions of an action take the place of the list, as before: a panel over a panel would be too much.
- An older RichChooser and the other presenters draw the actions as a list of their own.
- Plugins load by name, so "Add Search Words…" and "Add to Favorites" came before "Open". A command that takes a row of any kind now comes last.

## [2026-12-31] decision | The layout `large` is the default
Owner: "I want to make Amber the default theme. Like Amber large". Amber was the default already; the layout was `standard`. Who has set no layout sees larger rows, with the description on a second line. The pictures of the README show it.

## [2027-01-01] decision | Voice has a key by default, and a page of its own in the settings
Owner: "should we have an auto-key?" and "lets voice-control be a main setting option in the settings". Speak a Command has `ctrl+alt+v` in every app, the key that the documentation showed. It is declared only while VoiceInput is loaded, so nobody else loses the key. Dictate has none: one global key is enough.
- The window makes the page from the `category` of the settings: one that is none of the launcher's own is a page beside them. It shows the page of the plugin, so there is one place to change. It is there only with VoiceInput loaded (owner); the plugin's page says how to load it. The kernel names nothing.
- General lists the keys a person starts with (owner): that of the default picker, whichever list it is, and those in every app of a plugin with such a page.

## [2027-01-01] finding | Two reviews of the documentation on the core
One compared it with the code, one read it as a newcomer and as a plugin author. Corrected: that picks move found files, what "no" does to an open list, smart case, the argument loop and the context in `devdocs/design.md`. Added: what a file that does not parse costs, that a `global` key with a `when` is taken in every app, which of two entries with one key wins, and how the parts of the first plugin example connect.
- A second round took the plugin guide, by running its examples, and the text on each plugin. It found three bugs as well: `${selectedText}` in a shell command gives an object, a long selection is shared as the page in front, and a link whose only hole is a question opens without asking.
- Left as it is: the text is not kept when the launcher is closed from the actions of a row. The documentation says so now.
- `kernel` stays the word in the code and here; the README says core.

## [2027-01-01] done | Fifteen features for apps, windows, dates, reminders and links
The owner chose them from a list; four sessions built them, merged in 0.135.0. Tested against the fake host only; what has to be seen is in "See it on screen".
- Apps and system: Restart, Force Quit, Quit All Apps, Quit All but This, Hide Others, Sleep Displays, Toggle Hidden Files, Toggle Stage Manager, Set Volume to….
- Windows: fourths, sixths, full height and width, layouts in points, Restore, and arrangements. "Arrangement" is the word for all windows, since "layout" is the place of one.
- Percent in sums, dates, time zones, calendar week and Unix time in plain JavaScript (`plugins/dates.js`), so without `qalc`. The list `reminders `, and the next event on top of the empty launcher.
- Placeholders for the date and the clipboard, with modifiers; snippets of the person's own; links that open in an app or go to the open tab.

## [2027-01-01] decision | Web searches ship as links
This answers the question on the six searches of the Lua launcher: yes, with Google Scholar among them. Its Hammerspoon search is left out, as its address gives a 404. Links of the person's own replace the shipped ones.

## [2027-01-01] finding | A placeholder inside quotes of a shell command could run as code
`echo "${selectedText}"` put the quoted value inside other quotes, which ends them. Such a command is now refused with a message, so an existing one needs its quotes removed. The same risk is in AppleScripts, where only the documentation warns.

## [2027-01-01] finding | The permission to control other apps has three names
"Accessibility" before macOS 27, "Device Control and Data Access" in 27.0 to 27.2 (seen on 27.2.1), and "System & App Protection Override" from 27.3 on (Apple). The start page shows the one of this macOS.

## [2027-01-01] decision | The ColorPicker of treyg is used, none is built
It shows macOS's own magnifier and copies `#RRGGBB`. Its action is a row once the Spoon is loaded. For expansion while typing, the Spoon Snippets of the same author is named in the documentation. Both were read, not run.

## [2027-01-01] done | Faults that four descriptions of the core found
Four agents each described the core from another side, to find the clearest explanation. What was hard to explain was often a fault. Corrected, each with a test that failed before:
- After No at a confirmation, the second text argument took the first typed text again, and Yes ran with it.
- A key on a row that the command cannot use acted on the app in front. It is refused now.
- A question of a command that leaves the list open was covered by the list, or closed it. It stands over the list now.
- An error in `options` or `confirm` closed the launcher without a word.
- Voice ran commands that `quickOpen.without` switches off.
- A selection of more than 1,000 characters was not shared: the page in front was sent in its place. The same for a QR code.
- Still open, for the owner: who wins when a name is used twice (the first for plugins and context keys, the last for lists, presenters and rankers), a misspelt name in `when` and a source that fails show no problem, and a plugin of its own for the theme.

## [2027-01-01] decision | One page says how the core works
Owner: "we really need to nail the documentation of the core and the model". `docs/how-it-works.md` is made from the four descriptions, and the README has the short version. It starts from one example, the row for Mail, since definitions first were "a bit too abstract" (owner).
- Commands act on **items**. That is the word of the code and of VS Code's `viewItem`; "thing" only explains it, and "object" is a word of JavaScript.
- The **catalog** holds items. Each has a kind, and `command` is one of them, as in the code. "Command catalog" was too narrow.
- "Source" may become ItemProvider (owner). CommandProvider would say half of it. It would rename `sources` in the plugins and in the settings of people, so it is planned first.

## [2027-01-01] done | Screenshots, PDFs, a collection of files, and links to commands
Chosen by the owner, built in two sessions, merged in 0.136.0. Tested against the fake host, the PDF tools also with the real programs; what has to be seen is in "See it on screen".
- Paste Latest Screenshot and `screenshots `; Split into Pages, Extract Text and Make Smaller; the collection, whose "All N Items" is one item with many paths, so the file actions take it as they are.
- Copy Link asks before it adds a command to `urlhandler.commands`, since any web page can then run it. Configure Command and Configure Plugin open the settings window at that place.
- Go to Folder in Dialog is off as shipped: it types into macOS's own path field and is not proved on screen.

## [2027-01-01] finding | What makes a PDF smaller
`qpdf` saves next to nothing on a scan. macOS's filter "Reduce File Size" took a scan of 600 dpi from 4.47 to 0.20 MB, but made one of 150 dpi twelve times larger. So both are tried, and the filter counts only when it saves 10% more. It lowers pictures to 144 dpi.

## [2027-01-01] finding | A key for one Mac does nothing on its first press
A `global` key with a `hostName` condition does nothing on the first press after a reload, as the name is read only then. Documented, not changed.

## [2027-01-01] done | Text is rewritten in place, and translated while typed
Chosen by the owner, merged in 0.137.0. `rewrite.prompts` are rows that change the selected text with Apple's model (`fm`), one command and one answer, so no chat. `good morning in german` gives its translation after a pause. Copy Local and Public IP Address, Count Words and Generate Password came with it; the public address asks ipify, on a pick only. With this, every feature that the owner chose in this round is built.

## [2027-01-01] finding | What Apple's model does to a text
Tried with invented texts, 0.3 to 6 seconds each. Correcting works in English and mostly in German: `Ich habe … gegangen` was left in one answer. Improve Writing and Make Shorter can change the meaning, so their result has to be read.
- From a long text it leaves out sentences and says nothing: 8 of 45 at 2,900 characters, none of 31 at 2,000. So 2,000 is the limit, and a correction with other lines or another length is refused. One short sentence can still get lost.
- An instruction inside the text is edited and not followed, but a forged closing tag misled Improve Writing and Make Shorter. What they can do is change that text, nothing else.

## [2027-01-01] decision | The words of the model, before the code
The owner went through the words with me. The pages use them first; models review them before the code is renamed.
- **Row** is no word of the model: a row and its item are one object, and "row" is only the line on the screen.
- **Filter** decides what stays and **rank** the order, since "match" sounds like both. A matcher stays the word for speech.
- **Context** is the state of the Mac now, made of context keys. Some hold an item, such as `frontmostApp`, and some only yes or no.
- **Condition** (`when`) and **requirement** (`requires`) are parts of their own. A prefix belongs to a list more than to a command.
- **List** stays: ItemList adds nothing, and Collection is a plugin. **Catalog** is enough, as there is one.
- Favorites and aliases are plugins made of these parts, so they are no words of the core.

## [2027-01-01] decision | Changes to the core are listed apart from plugins
Owner: "clearly mark them in the sense that those are kind of extensions or changes to the core or the workflow model, which is okay, but we just need to be more careful with those because they're not just kind of like plugins we build". They have their own group in the ideas of `ROADMAP.md`, need an agreed design first, and are built one at a time.

## [2027-01-01] decision | Events come from outside
Owner: "maybe also we should just clearly in the documentation describe how this can be done". A command on an event needs nothing in the core, since `executeCommand` and the links are there. Shortcuts has triggers on the Mac for a display, an app, a time and more (its own texts on macOS 27.2, and Apple's guide), MacWatcher has sleep, wake and the theme, and `init.js` the rest. So no Spoon for events is built. Not tried with a real event.
- It has a page of its own, `docs/events.md` (owner).
- Idea of the owner: one shared shortcut with all triggers that hands the events to Hammerspoon. On macOS 27 a shortcut can have several. Not known: whether it can tell which one started it. It would add what Hammerspoon does not notice: a Focus, an email or message, an alarm, a place.
- Left open: a command that would have to ask, or asks if the person is sure, opens the launcher though nobody is there.

## [2027-01-01] finding | RuleEngine brings rules, not events
[RuleEngine](https://github.com/0x3444ac53/hs2-RuleEngine) (MIT, 1.1.0) was read, not run. It has sources, a filter and rules with an action, all written as functions in `init.js`. It brings no source for a display, an app or a time: one wraps a watcher of Hammerspoon with `fromSubscription`, which needs something with `start` and `stop`, such as a path watcher. An action can call `executeCommand`. So it helps with many rules on one event, such as sorting Downloads, and replaces neither Shortcuts nor MacWatcher.

## [2027-01-01] decision | Full integrations belong in Spoons or apps
Owner: "its not our goal to provide full ai integration. if someone builds a spoont that, in the HS chooser lets you interact with AI, we dispatch to it. but not integate it ourself", and "generally, such full fledged integatiosn like ai belong to spoons". Written down in `docs/how-it-works.md`, with a line in the README.
- Snippets stays a small plugin: it is a list that pastes. The expansion while typing is the Spoon Snippets by treyg, whose snippets the launcher lists already.
- Widgets are open again (owner): a way to run a command from outside. Apple's Shortcuts widget runs a shortcut, and a shortcut can open the address of a command. Not tried.

## [2027-01-01] done | New files, templates and recent documents (0.138.0)
The list `new ` gathers by title or the keyword `new`, and names no plugin. Recent documents come from the app's own File menu, so only while it runs: Spotlight does not know which app opened a file, and macOS's own lists could not be read ("Operation not permitted").

## [2027-01-01] decision | A source stays a source
Owner: "yes correct the text". Four reviewers (Opus, Sonnet, Haiku, Fable) read the model against the code. All say that it holds; three of four are against ItemProvider, as it changes 51 plugins and people's settings and clears up nothing. So the pages say source again, and a list stays a list there and a picker in the settings.
- Corrected on `docs/how-it-works.md`: a command is what runs and is only shown as an item; a highlighted item of another kind is ignored; a list's prefix comes before a command's; some context keys are about an item; an item without a kind has no actions. Added: `kinds` of a source, lists of fixed commands, prefixes of commands.
- Left open: a misspelt kind gives no problem; the mode `list` of a source and a list are two things; `preferCurrent` is set wherever `current` is.

## [2027-01-01] finding | hs2 gives no answer that comes later
`hs2` prints `{}` for a promise and knows no `await` at the top level, and `executeCommand` always returns a promise. A script gets an answer only if the command's `then` writes it somewhere.

## [2027-01-01] done | The launcher from outside is one page
Owner: a script that uses the launcher as its picker is "just also like the react to events that we need to describe how to access some functionallity of the launcher from extern". `docs/events.md` has events, a button on the desktop through the widget of Shortcuts, and a question from a script. The core needed nothing: `quickOpen.input` gives the answer, and undefined when it is closed. The way through a file was run with a stand-in for the question; the question from a real script and the widget were not seen on screen.

## [2027-01-01] done | Calendar events, free times, colours, Spoons, folders, video and the command line (0.139.0)
- An event goes to the calendar app as an `.ics` file, since `hs.eventkit` makes none and AppleScript needs a permission of its own. What is not clear in the line makes no event.
- Free times: Hammerspoon does not tell what was answered to an invitation, so a declined one can count as busy.
- The list of Spoons reads `data/catalog.json` of awesome-hs2, which is built from the topic `hammerspoon2-spoon` (owner: "We should not come up with our own new logic").
- ffmpeg makes the smaller video too: on three test clips its files were 1.3 to 11 times smaller than those of `avconvert` at equal or better measured quality.
- No MCP server (owner: "I don't think an MCP would be necessary"). `docs/events.md` says how an agent runs a command: by the address, limited by `urlhandler.commands`, or by `hs2` with full control.

## [2027-01-01] finding | One shortcut for all events does not work
The owner made one shortcut with two automations, an app that opens and a time of day, and an alert with its Automation Input. The app's alert named the app; the alert at the time was empty. So a shortcut cannot always tell what started it, and a bridge for all events would have to guess. One shortcut per event, which opens the link of its command, stays the way (`docs/events.md`), and no Spoon is built for it. Other triggers were not tried.

## [2027-01-01] done | Focus, notifications and the order of favorites (0.140.0)
- macOS has no call for a Focus, so Start Focus runs a shortcut of the person's and gives it the time at which it ends. Not tried: whether the Time field of Set Focus takes that text.
- Notifications are closed through `hs.ax`, as ShutUpMac does. Only an action whose whole name is Close or Clear All is run, never a button of the app. Not tried on macOS 27.2.
- A new order of favorites is written once the launcher has closed, as writing the settings closes it.

## [2027-01-01] done | What Maccy keeps, as rows (0.141.0)
`clipboard ` reads Maccy's database, read only: Maccy has no AppleScript or URL scheme, and its actions for Shortcuts give one copy at a time. macOS should ask for access to data from other apps; not seen yet. The table layout comes from Maccy's published source, and the owner's history was not opened.
- A pick goes through `quickOpen.acceptWithoutHistory`, and the recent commands, favorites and keys leave such a row out, so nothing of a copy is kept.

## [2027-01-01] done | A command becomes an Apple shortcut
Owner: "could we offer a action to setup a apple shortcut ?". "Create Apple Shortcut" on a command writes a file with the actions URL and Open URLs, signs it with `shortcuts sign` and opens it, and the person clicks Add. A first file made by hand was signed and accepted by Shortcuts on macOS 27.2. Shortcuts documents no link that fills in a new shortcut, and no way to set its automation from outside, so the person adds that.
- The manual of `shortcuts` (2021) says that the mode people-who-know-me signs on the Mac; Apple's guide says that Apple gets a copy. The question before it says so.

## [2027-01-01] decision | One overview of plugins, Spoons and extensions
Owner: "we kind of have one big feature plugin spoon extension overview to work on". `devdocs/plugin-inventory.md` went into it, brought up to date: 105 plugins, of which 26 are parts of the launcher, 8 have some core of their own and 71 pass on. The overview is kept on the owner's Mac and is not published, as it also holds the notes on other launchers.

## [2027-01-01] done | The launcher is in the awesome-hs2 list
The entry is in https://github.com/hugoh/awesome-hs2, seen in its README today. The topic is closed.

## [2027-01-01] done | Papers by DOI or arXiv number (0.143.0)
New plugin `papers` with the prefix `doi `, and `lib/papers.js`, which reads the identifiers. Not `paper `, as that would catch a search such as "paper draft". The BibTeX and the reference come from doi.org, which is asked only when the person picks one of the two commands. 8 real requests: 6 gave the text, 2 the right message. 4 of 4 DOIs were found in the owner's library, read only.
- Adding a paper to Zotero is not built: the address that takes BibTeX without an account is not in Zotero's documentation and does not look for duplicates, and the local API takes finished items, not a DOI. The browser connector does it.
- DataCite uses APA for a style that it does not know, and does not say so.

## [2027-01-01] decision | One public list of features, sorted by who does the work
Owner: "it could also be one huge list, and plugin we have is just features already buildt", and "this list should also hold what we havnt. build or decided against, since i may change my mind regarding them". `devdocs/features.md` has them by topic. What no tool does, such as notes of our own, is not built here: it becomes a Spoon first, and a plugin passes on to it. Eight plugins have some logic of their own and are marked as exceptions.

## [2027-01-01] done | The open document, Append to Clipboard, Zellij and VPN (0.144.0)
- The file in the window in front is an item, read through Accessibility (`AXDocument`) with at most 0.1 s for each of two requests. Commands that leave a file as it is take it by themselves; Rename, Move to and Compress do not. Changed: from the palette those commands use the open document at once, where they asked before.
- Append to Clipboard gives plain text, and changes nothing when the copy is private, a file or a picture.
- Zellij: a pick goes to the WezTerm pane that shows the session. Which one it is comes from Zellij's cache folder, which is not documented; without it the pick attaches in a new tab. `zellij options --attach-to-session` puts an empty session in the place of an exited one, so `zellij attach` is used.
- VPN: `scutil --nc` lists and starts connections; reports of 2017 and 2018 say that it lacks IKEv2 connections made in System Settings. Without a name that it knows it waits for ever, so the connection is looked up first. Proton VPN is listed; no documented way to control it from outside was found, and no VPN was switched in a test.

## [2027-01-01] decision | Five extensions of the core
Owner: "yes i like all extensions. we can also still later change aspects of them. but lets build them", and "i think i also want the pass result on now". This replaces the earlier "not yet". The plan, with what is open, is `devdocs/core-extensions.md`.

## [2027-01-01] done | The item that a command returns goes to the next (0.145.0)
In `runCommands`, by kind, as if it had been picked. No new word or field; what `run` may return is now written down in `devdocs/design.md`.
- An item that the next command refuses by its `when` stops the sequence, as for a key on a row. Otherwise the command would act on the Finder selection in its place.
- For the same reason a command that gives an item has to return a `code` when it fails. The image commands returned nothing or a list of paths; they now give a `file`, and `{ code: 1 }` when a picture failed, also when others were made.
- `files.compress` gives its archive. Other commands that make a file can follow when a sequence needs them.

## [2027-01-01] done | A modifier as a key (0.146.0)
`shift shift` is VS Code's spelling (release notes of 1.54). One tap, `cmd` or `rightcmd`, is ours, as VS Code has none. A tap and the pause between two are at most 0.3 seconds, a guess to be tried on screen.
- The Spoon ModifiersBinding was not taken: the key would then be set in `init.js` and not in `keybindings.json`.
- One watcher hears the modifiers, the other keys and the clicks. A second watcher that runs only while a modifier is down would hear less, but macOS keeps no order between two, and `cmd+c` could then count as a tap. It only listens, so no key is held up.
- Not proved on screen: what `hs.eventtap` reports with real keys was read in its source, not run.

## [2027-01-01] decision | The way into the other three extensions
Owner: sending the text by `shift+cmd+k`; marking by "tab but make configurable"; return with marks shows the actions; the grid "anyway. we can later change it", drawn by RichChooser.

## [2027-01-01] done | The typed text goes to a command (0.147.0)
`quickOpen.sendText` opens a panel over the list, drawn as the actions of a row are.
- It lists the commands for an item of kind `text`, but not those for any item, and every row of the first list whose command still needs a text. `quickOpen.fallbacks` does not limit it, `quickOpen.without` does.
- A command that takes a text both ways is listed once, with the item.
- The check of a command sees the text before the panel lists it. A check that fails because an earlier answer is missing lists the command, and is made again when it runs.

## [2027-01-01] done | Several rows, then one action (0.148.0)
`tab` runs `quickOpen.toggleSelection`, an entry of the shipped keybindings. The field of an argument is `canPickMany`, VS Code's word in its quick pick; the plan had `many`.
- `run` gets a list also for one item, so a command has one case to write. A call with one item still works, as the kernel makes the list.
- Return with a selection opens the actions (owner). A single selected row has all its actions, two or more only those for several.
- The commands that take several: the files (not Rename and Open in Terminal), Collection, Images, PDF, Video, Share, the apps, processes and tabs. Others can follow when they are missed.
- A person's own action, from `actions`, is for one item and is not offered for several.
- The five copies of the code that reads the paths of an item are now `lib/paths.js`.
- The contract has a new field, so it waits for a tag.

## [2027-01-01] done | A list as a grid, the launcher's part (0.149.0)
A list names the presenter `grid`, as it could name `keyPanel`; a plugin has no new field. RichChooser draws it with its layout `grid`, and without that layout the list stays a list.
- A list reached by its prefix is now drawn by its own presenter when that one takes typing. Before, only `quickOpen` with `picker` did that.
- `listsOnly` keeps questions out of the tiles: Yes and No as two large tiles would help nobody.
- Screenshots had the same icon for every file. `qlmanage`, which macOS brings, makes small pictures of them in a temporary folder, once for each file. The pictures themselves would take much memory.

## [2027-01-01] finding | An app icon must reach RichChooser by its name, not as an image
macOS gives the icon of an app or a file at 32 points. RichChooser 0.24.1 makes a large copy
when it draws one larger, but only of an icon that it loads itself. The launcher gave it a
finished image, so app icons were blurred in a grid. `iconOf` now passes `{ app }` and
`{ file }` on, also to KeyPanel; fonts, file types and pictures stay images.

## [2027-01-01] decision | Show Icon Table is gone
Owner: "should we remove show icons table now that we have icons grid view". `icons ` shows the same icons as a grid, searches the same names and copies the same name, so the command `codicons.showTable` and its page in the browser are removed. A key on that command does nothing any more.

## [2027-01-01] done | The whole documentation reviewed
Three agents read the README and the pages of `docs/` against the code and ran the examples; their findings were checked before a text changed. Found wrong: an example for `root` that took Favorites and Next Event away without a word, a key used twice, two lists of what is off or what asks, and when an alert comes. Missing and added: the apps that the launcher uses, questions for an AI app, units and currencies, tabs, bookmarks and history, what `run` gives back, a table of the commands that need no explanation. Order: `using.md` has nine groups, permissions first; `configuration.md` keeps keys, lists and looks each in one place; `events.md` starts with the address of a command. The anchors stay, but for "Your own lists", now "Lists from a command line", and "Style", now "Look". The contents of a page name its sections of the second and third level, and a test checks that.

## [2027-01-01] done | Dictate takes own words, replacements, clean-up and muting
Settings `voice.words`, `voice.replace`, `voice.cleanUp` and `voice.mute`, all off at first, go to VoiceInput 0.3 as they are (owner: "Connect them"). Dictate only: a cleaned-up command would be another command, and whether words help Speak a Command is not measured. Only what is set is passed on, so an older VoiceInput works as before. A failed clean-up still pastes the text and says why.

## [2027-01-01] finding | Emoji & Symbols has the globe key now
Owner: "the emoji picker does not seem to open anymore". On macOS 27.2.1 the menu item has the globe key in all nine apps looked at, and macOS's log shows no request for the picker from the app in front after the launcher pressed `ctrl+cmd+space`. The command now picks the item in the menu of the app in front, as Start Dictation does; the key is left for an app without the item.

## [2027-01-01] decision | Only `>`, `?`, `recent ` and `context ` are prefixes at first
Owner: "i think i want to keep our vscode ones but drop the rest", "also recent", "and context". There were 66, more than anyone remembers, and each took searches away from the first list: `color pick` opened Colours with "pick" and never found "ColorPicker: Pick a color". Raycast and Alfred leave such words to the person too. A list opens by its name from the first list and from `?`, which now shows lists without a prefix; a row whose whole title is the typed text comes first. `palette: false` keeps a list that only a command opens out of both, `keywords` are more words for a list (`prs`, `doi`). Commands and the shipped web searches lost their prefix too. Who wants one sets `pickers.<name>.prefix`; for a command that is not possible. The tests give the old prefixes back in `tests/prefixed.js`, since they get into the lists by typing. Also new: colour and color are the same word.

## [2027-01-01] done | All emoji as a grid
Owner: "can we also build emoji as chooser grid". The plugin Emoji reads macOS's own files in the private framework CoreEmoji: 1,900 names, and about 25 search words for each, by a number that is the place in `emojimeta.dat`. Nothing is shipped or downloaded; the order is the collation "emoji" of `Intl`. These files are not documented, so a test reads the real ones, and without the words the names still work. Search words of a row now count up to 400 characters (160 before), as macOS has more for an emoji. RichChooser gets an icon only when it draws the row: 49 of 1,900 in the grid, where all of them would take some seconds. Left out: skin tones, other languages.
Fuzzy matching puts `locomotive` before ❤️ for `love`; with `contiguous` the order is good, but that needs a way of matching for a single list. Owner: "leave it".

## [2027-01-01] finding | Hammerspoon loses output of a program that is cut inside a character
Owner: "when i try to open it it says the emoji of macos could not be read". `hs.task` 2.0.1 hands over output in pieces of 16 KB, and a piece whose cut falls inside a character that is not ASCII never arrives, without an error: 15,676 of 44,250 characters of the emoji names came. Node's `execFile` does not do this, so the tests passed. The plugin Emoji now asks for ASCII (`iconv -t JAVA`), and its test drops such pieces. `exec` in `host/index.js` has the same fault for every other plugin whose output is longer than 16 KB and not ASCII.

## [2027-01-01] done | The output of every program arrives whole
Owner: "Yes, fix it". `HSTask.swift` decodes each piece of output by itself and skips one that is not UTF-8. `exec` in `host/index.js` now lets each program write base64 (`"$@" | base64` in bash, with the program's own exit code) and `host/output.js` decodes it as a whole. Bytes that are no UTF-8 become a sign each, where the piece around them was lost before. Tried inside Hammerspoon: 400 KB with umlauts and emoji, exit codes, errors, stopping, about 5 ms for a run. The errors of a program (stderr) go the old way, as they are short. A program given by its full path that is not there now ends with 127, where it was -1; no plugin reads that. The workaround in the plugin Emoji is gone. The fault is not reported to Hammerspoon 2 (owner: "leave it").
Finding: a function of `hs.*` cannot be passed on by itself ("self type check failed"), so call it on its module.

## [2027-01-02] done | Plugins, core and documentation reviewed by four models, and what was clear is fixed
Owner: "start review agents of each model to review and asses all plugins, their documentation", then "fix all the fixable things. wait with the things that need discussion". Agents of Haiku, Sonnet, Opus and Fable read a frozen copy; each finding was checked in the code before a change.
Core: one bad part of a plugin (a wrong `requires`, a context key that is `null`, a row that is no row, a presenter that throws) no longer takes other parts with it; a command or a prefix that is there twice is shown; a long text no longer stops matching by words for seconds; `app == Safari` means the text, as in VS Code; a mistake in `keybindings.json` no longer repeats what stands there.
Plugins: Sync and Publish Branch ask as Push does; Merge and Rebase take a branch that is only on the remote; a date or a unit is copied also without the Calculator; the Calculator takes `sin`, `cos`, `atan`, `ln` and `exp`; a selection that is too long is said to be so, and the copied text no longer stands for it.
Texts: 78 descriptions rewritten: what it does for a person, how it starts, which permission it needs, and not how it is built. The reference was generated without the presenters of a Mac and gave a wrong default for `quickOpen.presenter`.
Two findings were wrong: "Keep Awake: Keep Awake" and "States: States" are not in the palette.

## [2027-01-02] done | The findings of the last reviewer
A command whose `run` fails after a while is said once, and no longer a second time by the command that called it. A command without `run` and a source without `rows` are problems at the start. `exec` resolves also when Hammerspoon throws. Left for the owner: the kernel names the kind `text`, the panel helper names `root`, and most `quickOpen.*` controls do nothing as a step of `runCommands`.

## [2027-01-02] decision | What the review left open
The owner went through the open points one by one; the work is in `ROADMAP.md`, under five items.
Documentation: one generated page for each plugin, with a longer text, examples, permissions and categories. Owner: "what belongs to a plugin goes to the plugin, what is general stays general". `devdocs/design.md` is split in three.
Commands: one generic AI plugin above the four services; a plugin Screenshots; Raycast out of Snippets; VS Code's clone off at first. Two overlaps of the review were none: Selection's Search the Web and GitHub's clone each run the other plugin's command.
Names: American in titles, setting names and ids, as in VS Code; British in explanations. Four plugins are named after what they do.
Core: three cuts in `kernel.js`, and the middle stays together; no names of plugins in the kernel; two parts with one name are a problem; controls say that they are keys; the collection outlives a change of the settings.
Tasks grow towards VS Code's and take Command Layer commands too, in a design of its own. That session also looks again at an engine for snippets, which was left to the Spoon Snippets on 2027-01-01.

## [2027-01-02] decision | The plugin pages follow Raycast's store, with pictures made from examples
Owner: "we could allow some generic way for plugins to define a workflow or commandsequence that generates a screenshot or gif", and, with pictures of an extension's page in Raycast's store, "maybe we should go a similar route". Read for it: Raycast's [rules for an extension](https://developers.raycast.com/basics/prepare-an-extension-for-store) and its [manifest](https://developers.raycast.com/information/manifest). Taken: one sentence for the description, a sentence for each command, categories from a fixed list, at most six pictures of one size and look, no private data. Raycast's authors take the pictures by hand; ours are drawn from steps that run as tests, so they cannot go out of date.

## [2027-01-02] done | Kernel cuts and small changes (0.155.0)
`core/kernel.js` went from 2,351 lines to about 2,130: reading a declaration is in `core/declaration.js`, the checks at the start in `core/checks.js`, the launcher's settings in `core/kernelsettings.js`. The suite passed on the cuts alone, before anything else changed.
The kernel and the panel helper name no part of a plugin: `chooser`, `ranking` and `keypanel` set the defaults of the settings that chose them, `workbench` says what kind typed text is (`typedKind`), and a panel joins the first list with `inFirstList`. A test looks for the names.
Two lists, rankers or presenters with one name are a problem, unless the later says `replaces: true`. The check found one in our own tests: a plugin `home` with a panel had replaced the list `home`.
A control of the launcher as a step of `runCommands` says that it works only as a key. The collection stays when a setting changes. `tools/generate-readme.js`, which nothing ran, is removed.

## [2027-01-02] finding | The launcher can be drawn as an SVG without Hammerspoon
Owner: "we dont have to save a png or screen shot every time, but could have like a dynamic svg". RichChooser works out a list of shapes (`compose` in `lib/layers/index.js`) before it draws, and that part needs Hammerspoon only for the width of a text and for icons. In a trial a script in Node ran it with a table of widths and the codicons, fed it the rows of the real kernel on the host of the tests, and wrote the shapes as SVG.
Against `picture()` in Hammerspoon, with the same two views: the same size (750 x 199 and 750 x 511 points), colours and places. Different: the icons, and the typed text is a little wider. One view has 4 to 13 KB with light and dark in one file; 15 steps of typing a sum have 47 KB, 7 KB compressed. The GIF of the README has 1 MB.
This is not the copy in HTML that was removed on 2026-12-29: the layout, the themes and the sizes are RichChooser's own. Not tried: a grid, the panel of actions, GitHub's page, a computer without Apple's font.

## [2027-01-02] decision | Spoons and plugins by others have pages too, with author and version
Owner: "ScreenEffects should also be shown in the docs. and it would be kind of have a version and an author". It takes back a part of the entry above on Raycast's store, which left authors out.

## [2027-01-02] done | Commands in the right plugin (0.156.0)
- `ai` is new: `ai.ask` and `ai.askAboutText` send a question to the service in `ai.service`, by running `<service>.ask`. A plugin with such a command is a service, so there is no list to join. The four `askAboutText` and `prompts` of the services are gone; each keeps its own Ask.
- `screenshots` is new: `system.screenshotToolbar` is `screenshots.showToolbar`; `system.captureScreen`, `captureSelection`, `copyScreen` and `copySelection` have `screenshots.` in front; `files.pasteLatestScreenshot` is `screenshots.pasteLatest`, and the list `files.screenshots` is `screenshots`. Its length is `screenshots.limit`, no longer `files.recentLimit`.
- `snippets.open` is gone: Raycast's search is a row of `raycast.commands`, which someone with a list of their own there has to add.
- VS Code's Clone Repository… shows with `vscode.showCloneRepository`.
A hard cut without old names. The owner's settings named none of them; only the use counted in `state.json` begins anew for these commands.

## [2027-01-02] done | Names and spelling (0.157.0)
Titles, setting names and ids are American; `tests/names.test.js` reads all that the plugins declare and failed on eleven names before. New ids: `windows.maximize`, `windows.maximizeHeight`, `windows.maximizeWidth` and `windows.center`, and the same names as `layout` of `windows.move`. The British words find them still, typed or spoken.
Shown names: Say is Read Aloud, Apple's Language Model is Do What I Say, TextCapture is Text from Screen, Spaces is Desktops, which "spaces" finds too. Their ids stay. "Read Aloud" and "Do What I Say" have no category, as it would say the same twice.
A placeholder and a message count as explanations, so they are British.

## [2027-01-02] done | Checks with the real Mac and no window
The owner asked whether the checks on screen can be automated, and for the helpers first. The kernel
takes the Mac and the screen as separate parts, so a second launcher runs inside Hammerspoon with the
real host and the person of the Node tests. Three checks as a trial: a calculation with `bc`, the
emoji list, a search with ripgrep. All pass, in 320 ms together. Each was seen failing on a broken
copy; the emoji check finds the output that Hammerspoon loses, which no Node test had found.
Keys, looks and the real window are not covered.

## [2027-01-02] done | The open checks sorted, and 26 of them by script
17 lines of the lists in the roadmap are gone: 9 are shown by `npm run test:app` now, and 8 by a Node test that was there already.
10 are shorter, and 23 are marked as possible with real keys. A check may change files in the folder that the runner makes, and
nothing else. Each new check was seen failing on a broken copy.
Found on the way, which no Node test had shown:
- `20 usd to chf` gave nothing where the Mac's region writes the currency first: qalc says "CHF 16.64". Fixed.
- Two pages of System Settings had the names of their programs, "PowerPreferences" for Battery and "HeadphoneSettingsExtension".
  The second also matched `settigns` by its letters, so the search for typing mistakes did not start. They are named after their ids now.
- A folder that macOS guards looks empty: a roadmap item.
- Zotero does not find a PDF without a parent item by its title, in its own API. Nothing to do here.

## [2027-01-02] revisit | Snippets have VS Code's files and syntax here, and expansion while typing stays with the Spoon
Changes "Full integrations belong in Spoons or apps" (2027-01-01) for one part. Owner: "should we not fully align with vscode", and on expansion: "i dont think we should make the launcher too dynamic". So the launcher reads `*.code-snippets`, asks for the gaps and pastes; a key expands the word before the cursor; nothing watches what is typed. The design is in `devdocs/tasks-and-snippets.md`.

## [2027-01-02] decision | A person's own action is a task, and a task is a command
Owner: "this would bring Your actions and Tasks closer together ? or unify them in one framework", "tasks could also just be Commands". Each entry of `tasks.json` is a command `tasks.<name>`. Its variables are its arguments, so the kernel offers it on the rows that fit, and no list of actions is needed. The words: everything that runs is a command; a task is a command that someone wrote in a `tasks.json`; the actions of a row are the commands that fit it. "Your Actions" is gone.

## [2027-01-02] done | Tasks and snippets in VS Code's form (0.158.0)
- Tasks: `npm`, `inputs`, `dependsOn` in parallel or in sequence, `osx`, VS Code's quoting, `options.shell`, `presentation`, Run Build Task and Run Test Task, and in the own file `open`, `commandLayer`, `match` and `when`. What cannot work is named, and never ignored.
- Ended, with a message that says what to do: `actions.own` and `snippets.snippets`. Gone with them: the plugin `actions`; `actions.addToRightClickMenu` is `tasks.addToRightClickMenu`.
- For plugins: a command can say `first`, and a plugin `endedSettings` and `files`. With `files` the settings window draws a list that is kept in a file of its own, and writes it there.
- `lib/jsonc.js` uses the vendored parser of VS Code, so a mistake is said with its line and column. The args of a list can ask; a question in its `cmd` is a problem.
- Fixed: `options.env` of a task was ignored without a word.

## [2027-01-02] finding | How VS Code quotes, orders and fills, read in the code of 1.151.1
An argument is quoted only when a space outside quotes would take it apart. A dependency that fails stops the task. A variable of a snippet that VS Code does not know becomes a gap with its name in it. `/kebabcase` also takes `myHTTPFile2` apart.
A terminal does not say when a program ends. The script therefore writes its exit code from a trap, also after ctrl+c and when the window is closed (`SIGHUP`); tried with zsh in the tests, not yet in Terminal and WezTerm.

## [2027-01-02] revisit | Secrets of a password manager can be copied from the launcher
Changes "they do not belong in a launcher" in `devdocs/features.md`. Owner: "if i have a github token or gitlab token, i sometimes need to copy it or paste it somewhere", "some people use keychain and some protonpass. we could support both", "cmd+k could offer show value". The password manager keeps the secrets and the launcher asks for one, so the rule to route to a tool holds. Not built: a store of our own, one-time codes, filling in a login.

## [2027-01-02] done | The plugin Secrets (0.160.0)
Proton Pass through `pass-cli`, the login keychain through `security`, and the token of `gh`. The rows have names only; a value is read after the pick, and is in no row, log or saved state. Insert lends the value to the clipboard (`host.clipboard.lend`) and puts back all forms of the copy from before.

## [2027-01-02] finding | What the tools for secrets give
`pass-cli item list --output json` has the passwords with the names, as the tests of Raycast's extension show; `lib/vaults.js` drops them while it reads. Its identifiers can begin with `-`, so they are given as `--item-id=…`. `security dump-keychain` without `-d` has names and no values. `find-generic-password -w` prints a password that is not ASCII as bare hexadecimal digits, which cannot be told from a password of such digits; `-g` marks it with `0x`. `hs.keychain` sees only what Hammerspoon stored itself. Not tried: `pass-cli` itself, which is not installed here, and a real password from the Keychain, as macOS asks the owner.

## [2027-01-02] done | A folder that macOS guards says so
Downloads and a typed path looked empty when macOS did not let Hammerspoon read the folder. When a folder gives nothing, `ls` is
asked why: "Operation not permitted" is macOS's guard, "Permission denied" is another user's folder and stays as it was. The row
opens the page of System Settings (owner: "offer to open the system setting at the right place"): Files & Folders for the folders
that have a switch there, else Full Disk Access. Spotlight still leaves the folders Downloads, Documents and Desktop themselves
out of what it finds for Hammerspoon; their files are found.

## [2027-01-02] done | "and" finds "&"
The owner typed "privacy and security" and did not find Privacy & Security. The two are a group in `core/synonyms.js`, for every
list and both ways, and `&` counts as a word in a title. So nobody needs an alias for it.

## [2027-01-02] decision | Generated pages are made for the website and not stored
Asked by the owner: as in mkdocs, and nothing about a Spoon is kept by hand here.
- The pages of the plugins and Spoons, the lists and the settings of the launcher are made in memory (`tools/generate-pages.js`) when the website is built. `docs/` has only what is written by hand. Written pages link to the address on the website, which the local build turns into its own pages.
- The website has each page as Markdown too, for `llms.txt`, as GitHub has no longer all of them.
- `npm run reference` is gone. `npm run versions` keeps `tools/plugin-versions.json` and refuses changed code without a new version.
- The text of a Spoon is in the Spoon: at the top of `lib/commandlayer.js` what it does in the launcher, else the start of its overview. Version, actions and the line that loads it are read from Spoons2 too. Which Spoons have a page follows from what they bring, so the list and `tools/spoons.json` are gone, and with them the topics of our Spoons.
- The page Spoons lists the accepted ones of awesome-hs2 (CC0), with version and author from each `spoon.json`. What one brings to the launcher is read from its `init.js`, which is never run. Without a network the build says so and lists ours only.
- A card names the actions that the Spoon adds, as the launcher names them, and the stars of its repository, which the Spoons of a collection share (owner).
- A Spoon by others that exports `commandLayer` has a page too, as ours (owner). Its text, commands, lists and settings are read from the source (`tools/lib/declared.js`) and never run. The text is theirs, on our website: no HTML, links by https only, pictures from the Spoon's folder only. Today none of the list has one but ours.
- The website is also built each Monday, for new versions of the Spoons.

## [2027-01-02] done | Which other signs people type as words
551 titles on the owner's Mac were counted: after `…` the `&` is the most common sign, in 12. Added: `+` as "plus", for names such as
Disney+, and plain quotes, dashes and spaces for the curly and fixed ones that Apple writes, as in Wi‑Fi and Don’t Allow. The
last are folded like accents. Left out, as no title has them: `%`, `@`, `#` and `/` as words.

## [2027-01-02] done | 1Password and Bitwarden in Secrets (0.162.0)
Owner: "install 1password and bitwarden, then add them". Installed with Homebrew: `op` 2.44.0 and `bw` 2026.11.2, without their apps and without an account. 1Password's app asks the person itself. Bitwarden's vault is opened by a session key: the launcher holds it in memory for 15 minutes without use, and gives it to `bw` as a variable. The master password is typed in macOS's dialog (`host.secrets.askOnce`) and goes to `bw` through its input. NordPass waits until someone wants it. Apple Passwords is left out: only the unofficial `apw` reads it, with a browser in the background.

## [2027-01-02] finding | What the tools of 1Password and Bitwarden do
Tried while signed out: `bw` answers in about half a second, `op` faster, and both rows to connect appear. Read in the code of `bw`: `bw unlock` asks Bitwarden's app for Touch ID first, but not with `--nointeraction` or a given password; `--passwordfile /dev/stdin` reads the password from the input; `bw list items` has the values with the names; `bw` leaves it to the caller to honour "Master password re-prompt" (`reprompt: 1`). `op item list` has no values, but what it calls `additional_information` can be the beginning of a note, so only the user name of a login is shown. Not tried: a real vault of either.

## [2027-01-02] decision | One page Extensions on the website for plugins and Spoons
Asked by the owner. VS Code's word, for the website only: in the guides, the settings window and the code a plugin stays a plugin and a Spoon a Spoon, which is Hammerspoon's word.
- One search, with a filter for the kind (built in, Spoons) and for the topic. The topics are ours; `TOPICS` in `tools/generate-site.js` puts each of awesome-hs2 under one of them, and an unknown one is under Other.
- Only Spoons that add something to the launcher are listed. The page says how many others awesome-hs2 has.
- `plugins.html` and `spoons.html` lead to it, with the topic.

## [2027-01-02] finding | The tests on GitHub hung without zsh
GitHub's Ubuntu has no `/bin/zsh`. The new tests that run a task for real waited for it without end, so the Lint run never finished. Eight tests are now skipped there, with the reason shown, as in `tests/fill.test.js`. Found by running the tests in a copy in which the path of zsh leads nowhere.

## [2027-01-02] done | Hands and a voice for the checks
The owner asked for more helpers, such as "some dummy speak input". `giveVoice` takes the place of VoiceInput and the microphone,
and `hands.js` types and presses without a real key. 13 checks on keys and 3 on voice are new; each was seen failing on a broken copy.
They show what the launcher does with a key or a sentence, not that macOS brings the key, how the window looks, or that speech is
heard right. Four lines left the on-screen list and nine are shorter. Checks with real keys wait for the owner's word.

## [2027-01-02] done | Examples for 78 plugins, and an order for the page Extensions
Each plugin that shows something in the launcher's list has an example, with made-up data in `tools/examples/`. Left out are those without a list or with one dull row: terminal, tailscale, rerun, hammerspoon, selection, imdb, qrcode, media, screenshots, voice, textcapture, largetype, say, menubar. The page Extensions shows first the six to start with (`FIRST` in `tools/generate-site.js`, the owner's choice: short, with Screen Effects), then the six Spoons with the most stars, one for each author, then all others.

## [2027-01-02] decision | Real keys only after a dialog, each time
Owner: "i always have to approve that this runs". `npm run test:keys` asks in a dialog on the Mac, with No as the first button and
as no answer, and there is no option that skips it. It is kept in `tests/app/`, so the Spoon that people install has nothing of it.
The keys go nowhere else: a file of the checks in TextEdit is in front, and this is looked up before each letter. It guards against a
run nobody asked for, not against a program that can control Hammerspoon already. Built and started without a key; its first run
is the owner's.

## [2027-01-02] done | My IP shows the addresses, and pictures in the general documentation
The list My IP has both addresses; the website for the public one is asked when the list opens, not before. The pages in `docs/` show pictures of the plugins by their address on the website, as any picture, so they are there on GitHub too and need no code. A test refuses one whose example is gone.

## [2027-01-02] finding | The first runs with real keys
All 19 checks pass, in TextEdit with RichChooser. What failed at first was in the checks, and not in the launcher:
- Letters sent without a pause between them are lost. The hands wait 30 ms after each.
- An arrow key has to say that `fn` is held, as a real keyboard does, or a hotkey on it does not run.
- The text from last time is selected 60 ms after the launcher opens. A letter that comes sooner is put behind it. Nobody types so soon.
- "Zoom In" is greyed out in a plain text in TextEdit, so the check picks another menu item.
Of the six checks that need real keys, those on `shift shift`, the key sequence and Fix Spelling have not been seen failing.

## [2027-01-02] decision | The documentation has seven groups, and one page for each topic

The six long pages became seventeen in the folders `start`, `use`, `extensions`, `configure`, `automate` and `write`; the sidebar of the website has the same groups. Who uses the launcher comes first, who writes for it last. The order follows VS Code's documentation and Raycast's manual.

- **One place per fact** (owner: "that I can point single agents at one part and just let them rework this without kind of making other things wrong"). The table in `docs/write/contributing.md` says what belongs on which page, and a test compares it with the files. No test finds two pages that contradict each other.
- `CONTRIBUTING.md` only links to the page Contributing of the documentation (owner), so that nothing is written twice. The file stays because GitHub shows it with an issue and a pull request.
- The old addresses lead to the new pages, also with a chapter (`MOVED` in `tools/generate-site.js`).
- The plugin reference stays one page, as it is searched and not read through.

## [2027-01-02] revisit | VS Code's snippets are there from the start (0.163.0)
Changes "opt in" of the design. Owner: "include vscode snippets by default". `"snippets.includeVSCode": false` leaves them out.

## [2027-01-02] decision | Tasks and snippets of a project, and no settings of one (0.164.0)
Owner: "i think not, since the launcher is more global". The snippets in `.vscode` are offered on the project's row and on its files, as its tasks are. Settings of a project are not read: the launcher has no open project, and a downloaded project could change it. Profiles that a person switches between are another matter and open (owner: "people can switch between global profiles").

## [2027-01-02] revisit | Profiles are back, in VS Code's form (0.165.0)
Changes "Dropped: profiles (one was in use)" of 2026-12-28. Owner: "people can switch between global profiles", "we should mirror vscode in the profile behavior". A profile has its own settings, keys, tasks and snippets, or takes one of these as a whole from Default. `workbench.settings.applyToAllProfiles` is VS Code's setting, and the context keys `currentProfile` and `hasProfiles` have its names.
- A profile is a folder in `profiles/`, so a part comes from Default when its file is not there. VS Code keeps that choice elsewhere.
- `host/profiles.js` decides which file counts, behind `readUserFile`, `writeUserFile` and `userPath`. Plugins do not see it.
- Which one is active is in `hs.userdefaults`, so that each Mac has its own and no file has to be ignored by git.
- Left out: a profile for a folder (the launcher has no open one), export, icons, and a history of what was used for each profile.

## [2027-01-02] done | Profiles like Raycast, Alfred, Spotlight and VS Code (0.166.0)
Owner: "build for me 2 profiles, one Alfred and one Raycast. Maybe there's even more". New Profile… has a field "Look and keys of". What it changes is in `lib/liketools.js`, from the manuals of the tools.
- It goes over what the profile starts from and does not replace it, so a person's links, folders and keys stay. That is also why a copy of Default is now the first choice.
- `space` for files and the right arrow for actions, as in Alfred, are not possible: the kernel keeps both keys for the search field. Picking a row with `cmd+1` to `cmd+9` has no command yet.
- LaunchBar is left out: its public pages do not name its default keys.

## [2027-01-02] revisit | A page can be read alone, and repeats what it needs for that
"One place per fact" went too far: the page Install only linked to the lines for `init.js` (owner). Now a page repeats the few lines that its reader needs, and only the details have one place. The setup is in the README and on the page Install, and a test compares the two.

## [2027-01-02] done | More checks by script
25 new checks: 19 without a window or keys, and 6 with real keys. They found no fault in the launcher. Of those without keys, each but "files: ~/" was seen failing on broken code. Some things to know:
- A key sent by a script with modifiers leaves them held for Hammerspoon. A command that waits for them to be let go took five seconds, so the hands let go of them.
- A session of Zellij that is killed within a minute leaves nothing to bring back, so Delete is not in a check.
- The sizes of the small pictures of screenshots are checked with a picture of the run, as macOS guards the person's desktop.

## [2027-01-02] done | An icon and a history of its own for a profile (0.167.0)
Owner: "build icons and history per profile". Both are in `profiles/<name>/profile.json`, as `icon` and `ownHistory`.
- The history is a choice and is shared by default: a profile like Raycast would otherwise begin without knowing what the person uses. One of its own begins empty, also in a copy, since its purpose is to keep things apart.
- The choice is not "the file is there", as with the other parts: `state.json` stays on one Mac, so on a second Mac the profile would take the history of Default.
- The launcher takes another history only when the file with it changes, and writes none into the file of another profile, for example when the folder was deleted in Finder.
- Export and import are still left out: the folder can be copied or kept in a repository of dotfiles.

## [2027-01-02] decision | The field for another tool is called "Like" (0.167.1)
It was "Look and keys of", which hid that Raycast and VS Code set the ranking too. Owner: "maybe to something like 'Like ...'". It is also the word of the table "Like Other Tools" in the settings window.

## [2027-01-02] done | Four models reviewed the documentation as readers
Fable, Opus, Sonnet and Haiku each read it without knowing of the others (owner: "clear, concise, coherent, well-structured, and user-facing"). Corrected is what was checked against the code or the page:
- Keys and Lists began with the format of the file. Now the easy way comes first, and each example has a heading.
- "Search and lists" had five subjects under one heading. Each has its own.
- Wrong: the README's name of the permission on macOS 26, "Reload" for a changed plugin (it has to be Hammerspoon's), the list "Event", paragraphs that were there twice, and references to a chapter on rankers that only `devdocs/design.md` had.
- A page has one name in the sidebar and in its heading, and no page says a sentence twice: two new tests.
- How a shipped plugin is tested and drawn moved from the pages for plugin authors to Contributing.

Not followed: "It should do what other launchers do, and more" stays (owner, before). The moving pictures do move, and "about half have fewer than 100 lines" holds without the comments.

## [2027-01-02] decision | A rewritten text is a suggestion first
The owner asked for it. The launcher stays open while the model writes, shows the whole answer in rows, and return pastes it. "Copy Instead" copies it, and escape stops the model and changes nothing. It is the question of `quickOpen.input` with options that come later, so the kernel stays as it is. A list that opened only with the answer would take the keyboard from someone who types by then.

## [2027-01-02] decision | Dictated text can be confirmed in the launcher
The owner asked for it, as a setting: `voice.confirm`, off at first. The text stands in the launcher's field, where it can be changed, and return pastes it. For this `quickOpen.input` takes `value`, the name VS Code has for the text of an input box at first. It changes nothing for a plugin that does not give it.

## [2027-01-02] done | Export and import of profiles (0.168.0)
Owner: "build export and import of profiles too". `lib/profilefile.js` has the format, with a version and a golden file in `tests/fixtures/`.
- The file has the settings as readable JSON and without comments. VS Code puts each file in as one line of text. Here a person is to look through the file, both before giving it away and before taking it.
- What a profile takes from Default goes along, also what `workbench.settings.applyToAllProfiles` names. The history does not.
- An imported profile is not made active, and the question before it says that it can run programs: `contextKeys` runs command lines as soon as the settings are loaded.
- Left out: an address in place of a file, and GitHub gists, as VS Code has them.

## [2027-01-02] decision | Where profiles live
Owner asked whether a profile could be a plugin, with a core that only gets the paths of the files. It is nearly so already, and stays:
- `core/` gets texts and no paths, as it never touches the disk. `host/profiles.js` decides which file a name leads to. `plugins/profiles.js` has the commands.
- The choice of the file cannot be in a plugin: `settings.json` is read before any plugin, and says which plugins are on.
- A profile is not a plugin: it is plain files, which a person and the settings window can change.
- The core knows of profiles in one place, `workbench.settings.applyToAllProfiles`, since it reads two settings files and names the one with a mistake.

## [2027-01-02] decision | The README says the goal, and begins with the quick start (owner)
- In place of "It should do what other launchers do, and more": the goal is a launcher with almost no restrictions ("openly configurable and extensible").
- The quick start is directly after the picture. "Under the hood" is gone, as "How it works" has the same.
- "How it works" is in the group Use, since it explains the words that users meet. "What a command requires" has a page of its own. "Write a plugin" is in two pages: what a first plugin needs, and `docs/write/more.md`.

## [2027-01-02] decision | A text that a model or the microphone made is confirmed by default
The owner: "generally make confirm the default more in general. and maybe give a hint that it can be made auto". `rewrite.confirm` and `voice.confirm` are on at first. Each step says how to switch it off: "Don't Ask Again", as in VS Code, for a rewritten text, and the line below the field for a dictated one. A command with one sure result, such as Format JSON, still does it at once.

## [2027-01-02] decision | Blocked access leads to its setting
macOS asks once. After a "no", a list has a row that opens the page of System Settings, and a command that failed offers the same in the launcher (`lib/access.js`).

## [2027-01-02] finding | No page of System Settings is known for a "no" to data from other apps
Maccy's history needs that permission. The owner saw no switch in Files & Folders, and Apple's page does not name one. Hammerspoon 2 had run since before the "no", and a reload does not make macOS ask again. So the row in Clipboard restarts Hammerspoon 2 (`hammerspoon.restart`). That macOS then asks is not seen yet.

## [2027-01-02] decision | Dictated text is confirmed in a form, not in the launcher's field
The owner: "the chooser is just one line". The form has a field with several lines for it. Return inserts, as in the launcher, and shift+return begins a new line.

macOS asks once. After a "no", a list has a row that opens the page of System Settings, and a command that failed offers the same in the launcher (`lib/access.js`). Where macOS keeps a "no" to data from other apps, which Maccy's history needs, Apple does not say; the row opens Files & Folders and names the way that should work: quit Hammerspoon 2 and open it again.

## [2027-01-02] finding | Secrets listed nothing but GitHub's token since 0.1.0
Found by the first check in the running app. `rows(ctx, signal)` in `plugins/secrets.js` left out `query`, so a program got the context in place of a signal and did not start. The Node tests had passed, because the stand-in ignores the options of `exec`. It now throws for a `signal` that is none, as Hammerspoon does.
- The checks in `tests/app/` keep the active profile in memory (`host.activeProfile`), so they never switch the person's own.

## [2027-01-02] done | cmd+1 to cmd+9, and a line below the rows (0.172.0)
Owner: "Yes, build command 1 to command 9 to pick a row", and "the real raycast has kind of like more hints at the bottom … maybe we need to go further in this way".
- The entry on the profiles said that there is no command for the number keys. This was wrong: `quickOpen.accept` took an `index` already. The keys are now in the plugin Launcher, counted from the top of the list and not of what is in sight.
- `quickOpen.showRowKeys` draws them, and is off at first: they would hide the keys of commands. Like Alfred has it on.
- The view has `footer(index)`. RichChooser draws it in the layouts that have a footer, `standard` and `compact`. Its keys go there as one sign, `⌘K`, since RichChooser takes `⌘` and `K` as a key of its own, which the launcher has already.

## [2027-01-02] finding | A restart does not make macOS ask for data from other apps
Hammerspoon 2 was started again, and macOS refused Maccy's history at once: `open` says "Operation not permitted", and no question and no request shows in the log of the permissions. So the list offers Maccy's own window, and the page Full Disk Access for who wants that. The restart itself opened the app too early: the host runs each program below a shell of its own, so `$PPID` was that shell. It now waits for the process id of Hammerspoon 2.

## [2027-01-02] decision | The documentation has a style guide (owner)
`docs/write/style.md` says how we write: principles, kinds of pages, language, form, words and how to review. It is from the proposals of four models (Fable, Opus, Sonnet, Haiku), the guides of other projects (named at its end) and the owner's rules.
- **Extension** is the word for both kinds, a plugin and a Spoon (owner).
  The settings window has a section Extensions and `Configure Extension` too (owner). Ids and context keys keep `plugin`.
- **Command on a row** in place of "action", also in the launcher: "Commands for Safari" (owner). Hammerspoon's own word for what a Spoon has in `bindings` stays "action".
- **Titles of commands in code style**, as `Lock Screen`, not in quotes (owner).
- **Lists are generated.** Only a choice is kept by hand, such as the four Spoons on the page Add extensions (owner).
- **No ASD-STE100** for what we publish: it is for our own notes and answers (owner).

## [2027-01-02] done | Four models reviewed all pages against the style guide
Each read all pages, and a quarter of the texts of the plugins. About 160 findings, many of them the same; those that held against the code are corrected.
- Missing, so that a reader got stuck: how to open and fill `settings.json` and `keybindings.json`, how to choose a theme, what an agent needs before an address works, how to update or remove the launcher, and a folder for the first example of a plugin.
- Wrong: a key sequence without the Spoon KeyPanel, two links, `Window: Close`, and the code for `categories`.
- Not followed: a page of its own for several Macs, and moving the rules of the core out of "How it works", which the owner has just placed.

## [2027-01-02] done | The checks start without `hs2` too
Where `hs2` does not answer, `npm run test:app` and `test:keys` give a line to paste into the console of Hammerspoon 2, and wait for the result. So nothing else needs control over Hammerspoon for them.

## [2027-01-02] decision | Our own Spoons name their author on the website, plugins do not (owner)
A Spoon is a package of its own, with an author in its `spoon.json`. The plugins are parts of the launcher, so the same name on each would be noise.

## [2027-01-02] done | The window: a hint line in every layout, the right arrow, space, and Tab's completion (0.173.0)
Owner: "do all of the ideas".
- `richchooser.footer` puts the line into layouts without one, such as `large`. On by default; Like Alfred and Like Spotlight have it off.
- `space`, `backspace`, `left` and `right` can have a command. Each press is looked at with an event tap (`host/fieldkeys.js`), which reads the cursor of the field, and the kernel says whether the field needs the key (`pressInField()`). So the earlier "not possible" is wrong, and RichChooser needed no change for it. A hotkey would take the key from an input method too, such as the space that picks a Japanese candidate.
- A key that is held goes on where it went first: holding the right arrow to reach the end of the text does not open the actions.
- Tab completes only a path, and the prefix of a list or a command. To complete each name, as Spotlight draws it, would take Tab from selecting rows nearly always, and gains nothing.
- RichChooser 0.26.0 has `takesTab: false`, as the launcher has Tab itself. With an older one Tab completes too, but nothing is drawn.
- `cmd+k` stays the key that is shown for the actions, as it works everywhere in the text.

## [2027-01-02] decision | Several rows are selected in a mode with checkboxes, and no longer with Tab (0.174.0)
Owner: "maybe not with tab selects, but rather with that one can maybe change into like a selection mode, and then there's like a checkbox or so per row", then "yes build it".
- `cmd+shift+s` or "Select Several" begins it, return and a click tick, `cmd+k` shows the actions for all, escape ends it. Tab only completes now.
- A question with several answers is in this mode from the start, and `cmd+return` is the answer. So one answer takes `cmd+return` too, where return was enough before. The line below the rows says so, and the placeholder where there is no such line.
- The button for escape says "Cancel" and not "Done", as the ticks are forgotten.
- The checkbox is RichChooser's (0.27.0), as any list can use it; what is ticked is the kernel's. Return leaves the list open through `onInvalid` of Hammerspoon's chooser.
- A panel of keys takes one answer, as it has no key to end with.

## [2027-01-02] done | cmd+0 for the tenth row, and commands of your own in the line below the rows (0.175.0)
Owner: "we could make it an option also in RichChooser ?", then "Build it"; "Make the words and keys in the hint line a setting too? -> yes".
- RichChooser 0.28.0 has `rowKeys` for a chooser of your own. The launcher keeps `quickOpen.showRowKeys`, as its keys are in `keybindings.json`.
- `quickOpen.footerCommands` belongs to the launcher and not to RichChooser, as it names commands, and the keys come from `keybindings.json`. So a changed key is right in the line too, and nobody writes a key twice.
- A command that does not take the highlighted row is left out. A question and the selection mode keep their own line, since it says how to end them.
- A click on a button now goes the way of a key (`perform()`), so each command of the launcher works there.

## [2027-01-02] done | The picture in the settings window is an SVG, and the page Look shows the themes (0.176.0)
Owner: "should the settings preview of the theme and style switch to SVG?", "maybe even drop the picture", then "Build it".
- `picture()` of the presenter keeps its name and gives the address of an SVG, with the Mac's icons and the shadow. Measured in Hammerspoon: about 1 ms for a change, against about 40 ms for the PNG. With RichChooser before 0.29 there is no picture.
- Looked at in a WKWebView with the content rules of the settings page, not yet in the window itself.
- The page Look has each theme in light and dark and each layout: `drawLooks()` in `tools/lib/examples.js`, drawn at each build of the website from the example of the workbench. About 5 to 8 KB each.
- Themes of VS Code are not in the gallery: the website is also built where VS Code is not installed.

## [2027-01-02] decision | An example can end with a picture of its result, and a Spoon declares its pictures (owner)
Owner: "in the screen effects, there we should maybe also have like an example of the launcher, so kind of show the workflow", and a Spoon needs "a way to declare kind of like images they want in the documentation". Of `show`, `result` and `preview` the step is `result`: the preview is the pane beside the list.
- The launcher is still played by the real code, with the real list of what the Spoon exports. Only the last picture is a file, and it is in the SVG, as an SVG in a page may load nothing.
- Pictures are Markdown in the Spoon's text, with a path in its folder, as the pages of Spoons by others had already. An example of those is not drawn, as it would run their code.
- Not built yet: one command that makes such pictures again in Hammerspoon, from functions that a Spoon exports; moving effects, whose size is not measured; the alert of a command as its result.

## [2027-01-02] done | The themes as pictures in the settings window (0.177.0)
Owner: "Maybe now we should also have a theme gallery in the settings.?".
- A setting with `enum` can have `enumPicture(choice, appearance)`. The window names no plugin: it shows the pictures of any setting that has them. The menu stays above them, for the keyboard.
- Each picture is asked for by itself, one after the other, as the first use of a theme reads its file: about 5 ms each in Node for the 22 themes on this Mac. Not measured in Hammerspoon.
- Six are shown at first, with the chosen one always among them. They keep their place until Show All, so that the settings below stay near.
- The light theme has only its menu: the same pictures twice would make the page long.

## [2027-01-02] done | The layouts as pictures too (0.177.0)
Owner: "does it also show the layout gallery ?", then "yes build it".
- Each is 360 points wide and 250 high, in the sizes of the layout itself, so that they can be compared. The large preview shows the true width.
- They are in the chosen theme, so after each change the page asks for all pictures again, and shows the old ones until the new ones are there.

## [2027-01-02] done | The themes and the grid in the README are SVGs
Owner: "should we also in the readme switch to a generated svg", then "maybe keep the gif, since it shows the confetty / but switch the stati ones".
- `npm run pictures` draws them in the running Hammerspoon, as only there RichChooser has the icons of the Mac. The rows come from the real launcher on the fake host, as for the examples of the website (`tools/lib/pictures.js`).
- macOS gives icons of 256 pixels, which made the grid 994 KB. `sips` makes them twice the size they are drawn with: 181 KB, against 607 KB for the PNG. The themes are 34 KB, against 196 KB.
- A test compares the texts in the files with what the launcher shows now. A change of colours or sizes alone is not noticed.
- `launcher.gif` stays as it is. It was made with `picture()`, which RichChooser no longer has, so a new one needs another way.
- `settings.png` is the page itself in Chrome, with the plugins on the fake host, default settings and pictures drawn in Hammerspoon.

## [2027-01-02] done | The examples on the website show cmd+k as a panel over the list
Owner: "yes add the cmd+k panel". Nine examples drew the commands on a row as a whole list, which is not what a person sees. The kernel says in `view.over` which list is below, and `svg()` of RichChooser 0.31 draws both. An older clone of Spoons2 refuses the option, so Spoons2 has to be pushed first.

## [2027-01-02] revisit | The rows show ⌘1 to ⌘0 by default (owner, 0.178.0)
Owner, after trying the keys: "please make the hints default". `quickOpen.showRowKeys` was off at first, as the numbers take the place of the commands' own keys on the first ten rows. That is still so.
- Only a presenter with `drawsKeys` shows them: another one would have them as text in the description of every row.
- The profiles like Raycast, Spotlight and VS Code have them off, as these tools show none.

## [2027-01-02] done | Twelve reviews, and their points on data, secrets and trust (0.178.1)
Owner asked for reviews by several models, and then "fix a1 to a5" and all of part A. The list with all points is outside this repository, in the shared notes of the sessions. Owner on the size of a fix: it is in proportion to the fault, "sometimes worse is better".
- A question with facts that a person has to read shows them as rows below Yes and No (`lib/textrows.js`). `confirm` is one line in the field, which cuts a long text off. Used for a project's task and for the import of a profile.
- `fs.exists` decides whether the name of a profile is free, as the disk has its own rules for "ü" and for capitals. macOS keeps "ü" in two forms.
- `Copy Link` has a list of the commands that run what their arguments say (`RUN_ARGUMENTS`). A new command of this kind has to be added there. A field in the declaration was not worth a change of the contract.
- Only a sentence in the documentation: a placeholder in the code for `python3 -c`, `osascript -e` or `ssh`, the name of a used secret in `state.json`, Bitwarden's key in a variable, and links to VS Code's extension.
- Left as it is: a value in a `case` inside `"$(…)"` of a task can run as code. A person has to write such a task first, and the fix was longer than the risk is large.
- Not tried in Terminal.app: that a control character runs the rest of a line. It does in zsh.
- Each point of the reviews, and its result:
  - A1, `New Profile…` overwrites a profile whose name has an umlaut: fixed
  - A2, An exported profile can contain tokens: fixed for settings; for the variables of tasks the text and a message tell you
  - A3, The question before a project's task runs hides a part: fixed: all that runs is listed below Yes and No
  - A4, `Copy Link` can open `shell.run` to every web page: fixed: refused, with the advice to make a task
  - A5, A failure in the middle leaves half a profile: fixed
  - A6, Import of a profile lists no command lines: fixed: listed below Yes and No
  - A7, Invisible control characters in a file name could run a command in Terminal.app: fixed: refused with a message
  - A8, Values are not quoted in scripts that are not `sh -c`: a sentence in the documentation
  - A9, A value can run as code in a `case` inside `"$(…)"`: left as it is: very unlikely, and the fix was too large
  - A10, The history keeps the service and account name of a secret: a sentence in the documentation
  - A11, A copied secret stays on the clipboard: fixed: after 90 seconds
  - A12, Bitwarden's session key is a variable: a sentence in the documentation
  - A13, The VS Code extension for our bridge runs any command from any `vscode://` link: a warning in the documentation
  - A14, A rename that changes only capitals can overwrite another file: fixed
  - A15, `Git: Clone…` reads a text such as `--upload-pack=…` as an option: fixed
  - A16, Small copies of your screenshots stay in a temporary folder: fixed

## [2027-01-02] done | Search and the order of rows after the review (owner: yes to all, 0.179.0)
- Matching: both sides are prepared by `plainOf`, in every script, with the place of each letter kept. ß, æ and œ are two letters. й, ブ and 한 stay whole.
- A title counts by its own match, or by 0.6 of the match with the hidden words, whichever is better. Before, a better place in the hidden words took the match away from the title. With the real titles `vsc` now gives the commands "VS Code: …" first and Visual Studio Code after them (place 15 of 438 rows, before place 3): fzf gives three letters that start words, two of them side by side, more than three far apart.
- Equal matches: the earlier place in the title, then the shorter title, then the order given. Lists with `order: "given"` or sections keep their order, as the reference says, and so do rows that only their hidden words find. Use decides before all of this.
- The one line proposed for slow searches was not enough: the ranking, not the list, is the cost. The ranked rows of a text are now kept while searches answer.
- Old rows of a search stay 0.5 s after the source is asked. In that time they can still be picked.
- Of several command prefixes the longest wins. A list's prefix still comes before a command's, as documented.
- Built and taken out again, as each cost more than its fault (owner: "the fixes should be in proportion to the thing they fix"): a second search with fzf's signs as letters, a time limit of 10 s for a source, and a line in the log for rows with the same label and no id. A sentence in the documentation says what to do in each case.
- Time for a key in Node with 10,000 rows and the ranker (median of 7, before and after): `r` 69 and 76 ms, `re` 28 and 39, `rep` 25 and 38, `repo` 23 and 28. Each answer of a search: 20 to 33 ms before, 0 to 2 ms after.
- Each point of the reviews, and its result:
  - B1, Hidden search words push a title down: fixed. `vsc` now has the "VS Code: …" commands before the app, until you pick the app once
  - B2, The default search does not find titles in some scripts: fixed
  - B3, `strasse` does not find "Straße": fixed
  - B4, Nothing decides between equal matches: fixed
  - B5, Every answer of a slow search sorts the whole list again: fixed: 0 to 2 ms for each answer
  - B6, Rows of the last search stay if the new one does not answer: fixed: old rows go after half a second
  - B7, One list that never answers switches the search for typing mistakes off: a sentence for authors in the documentation
  - B8, `us$`, `!important` and `^caret` find nothing: a sentence in the documentation
  - B9, Of two prefixes of commands the first one wins: fixed
  - B10, Two rows with the same title and no id become one: a sentence in the documentation

## [2027-01-02] decision | The findings of the twelve reviews are in `devdocs/`
Owner: "bring this document into devdocs. i.e. integrate it there". The points are in `devdocs/reviews-2027-01-02.md`; the three batches and the open questions are an item of the roadmap, as todos live only there.
- The full reports of the reviewers stay out of the repository: they are working notes, and the page has all their points.
- Decided with the batches: N1, N2, N4, N8, N10, N11 and N15, listed on the page.

## [2027-01-02] decision | The six open questions of the reviews (owner)
- Tasks replace `shell.commands` (N3), with a message that shows the new form of an old entry. One way to write a command line, and it is VS Code's.
- A command counts as used only when it ran (N5): "only what ran. but make it configurable if cheap".
- `shift+cmd+k` stays (N6).
- Files learn from use, as a setting (N14). It is an exception to the rule that a search keeps its order.
- "What a command requires" and "How it works" move to less prominent places (N9).
- No settings for one Mac only (N12).

## [2027-01-02] decision | Four smaller questions (owner)
- "Follow desktop" means a choice of the screen that the launcher opens on.
- In a question for several answers with selected rows, a click on another row answers with the selected ones. That is fine for now: RichChooser reports a click and return in the same way.
- `CLAUDE.md` keeps only what `AGENTS.md`, which it includes, does not say.
- Projects gets all recent folders of VS Code. Finding: VS Code 1.151 keeps 40 folders in `~/.vscode-shared/sharedStorage/state.vscdb`, and its menu, which the plugin reads, has ten. `globalStorage/state.vscdb` no longer has the list.

## [2027-01-02] done | The engine at its edges, and return answers a question for several answers
From the review of 2 January (C1 to C5, C7, C8, C10, C12 to C15, D10), and N2, which the owner accepted.
- In a question for several answers return answers at once, with the selected rows or the highlighted one. This changes the decision of 0.174.0: one answer took `cmd+return` there. `cmd+shift+s` selects the highlighted row itself and goes on to the next, as return can no longer do it. The checkboxes appear with the first selected row. The line below the rows says "Choose", or "Done" once something is selected.
- A return with a modifier is no longer special in such a question. If it is the key of a command, it does nothing there, as in every other question.
- Questions take turns. The command that asks has the turn until it has all its answers, and another one waits. What is opened inside a question has the turn of that question, or its commands could not ask.
- A command that is started by a call (a link, the voice, another command) while a question is open waits too. Before, it closed that question.
- Closing the launcher while a picked command still works out what it needs ends that command.
- The text of the first list comes back unless it was used, which is decided when the launcher closes. So a question that was left keeps the text too.
- Each point of the reviews, and its result:
  - C1: Escape or a click elsewhere closes the launcher while a picked command works out a value or its question. That command then does not run. Typed text is kept in the list
  - C2: A row that cannot be picked is no answer. With rows selected, return answers with them, also on such a row
  - C3: The key of a command does not take a disabled row, and says so where the command is for that kind
  - C4: Questions take turns (`takeTurn()`), in one launcher or in one that a command opened for itself. Questions nested in a question still work
  - C5: The selection is emptied when a command got the selected rows. The selection mode stays on. Kept if the command is left at a question, or takes no row
  - C7: One text as `keywords` counts as a list of one
  - C8: The command is left out, with a problem that names it and its argument
  - C10: One helper, `messageOf()`. An option without a title is left out, with the command in the log
  - C12: `hidePresenter()`: a plugin's presenter that fails is dropped with a problem; the launcher's own is a log line
  - C13: The session knows all its levels and ends the sources of each
  - C14: The list opens
  - C15: Decided when the launcher closes: the text comes back unless a command ran with it
  - D10: The empty text is a choice only while no plugin brings a default, so it is not offered for a presenter in the shipped set-up
  - N2: See the log entry

## [2027-01-02] done | Mistakes in keys, settings and conditions are shown with what to write
- An entry of `keybindings.json` with an unknown field is left out as a whole: without its condition a key would work everywhere. `systemWide` gets a message and is no second name for `global`, as one thing has one name and VS Code's ignores `when`.
- The names of keys are a fixed list from Hammerspoon 2.0.1 (`NAMES` in `lib/chord.js`). Single characters are not checked, as they depend on the keyboard layout; one that cannot be bound is an alert.
- Names in conditions are checked for global keys only, and not when the condition asks for the launcher or a row: the fields of a row are not known when the files are read.
- A removal that removes nothing is reported, but not for a plugin that is off.
- `enter` alone is refused with a message, until return can be chosen for a type of row.
- hs.hotkey calls the backspace key `delete`. `backspace` is translated now; before, `cmd+backspace` was never bound.
- `===` and `!==` are read as `==` and `!=`, and `<` and `>` compare texts that are numbers by size, as in VS Code.
- Each point of the reviews, and its result:
  - D1: An entry with an unknown field is left out as a whole, and the message says so. Without its condition a key would work everywhere, so no key is safer. `systemWide` "is called "global" here". The same rule holds for the keys of plugins
  - D2: A name that hs.hotkey does not know is reported, with the likely name (`pagdown`, `[Slash]`, `numpad1`). The list `NAMES` in `lib/chord.js` comes from `hs.keycodes.map` in the types and `KeyboardLayout.swift` of Hammerspoon 2.0.1. Single characters are not refused, as they depend on the layout: a key that Hammerspoon cannot bind is now an alert also for the open launcher, where it was a log line
  - D3: The condition of a global key that names no known context key or setting is reported, with the likely name, or with the plugin that is off. A condition that asks for the launcher or a row (`viewItem`, `hasQuery` ...) is not looked at, as the fields of a row are not known
  - D4: `enter` alone is refused, also with `global`. For G3, take out the one `if (!removal && chord === "enter")` in `readKeybindings`, its test, and the words in the `key` row of `docs/configure/keys.md`
  - D5: A removal that removes nothing is reported, but not for a plugin that is off. `args` must be an object, `global` true or false
  - D9: `Object.hasOwn` in `resolveSettings` and twice in `checks.js`
  - D12: `""` and `-` say how to take a key away. `cmd+k cmd+s` says what can follow the first key
  - H10: `===` and `!==`; `<` and `>` read texts that are numbers as numbers

## [2027-01-02] done | Extensions say why they failed, and lists and tasks can do more
From the review of 2 January (E1 to E5, C6, D6, D7, D11, F3, F4, F6, G1, H2).
- A list whose program failed has a grey row with the reason, in place of an empty list.
- "Copied" is said by `system.copy` only, so that there is one message, also for a secret, whose text it never shows.
- The calculator follows the region: with a decimal comma, `1.000` is a thousand.
- Rows of `shell.lists` can be JSON with Alfred's names. What a row runs comes from the settings only, as a program can pass on what comes from the web.
- A list that needs the row of another is opened from there only. Its row is `${from}`, as `${line}` is the row that was picked in the list itself.
- An input of a task can ask with a command in the person's own file only. In a project's file it would run before the task does, and the question whether to trust the file does not show it.
- The answer of such an input is quoted, unlike a typed one: it can come from elsewhere.
- Each point of the reviews, and its result:
  - E1: `lib/failed.js`: a grey row says what could not be read, with the last line of the error. Used for the sessions of Claude, branches, stashes and repositories, files and folders, screenshots, and lists of `shell.lists`
  - E2: A profile of Alfred's web searches starts from the shipped searches, which it replaced before
  - E3: `Add Search Words…` is offered on a row only
  - E4: `${query:/raw}` in a link leaves the text as it is. In a command line or a script it is refused. `docs/configure/entries.md` says what it risks
  - E5: "Failed: name", and below it the last line of the error, 120 characters at most
  - C6: The right arrow adds the grey letters, as Tab does
  - D7, D11: A type with wrong capitals is named with the right one. `${pick:…}` in a task is a mistake that points to `pickString`
  - F3: `Paste` under `cmd+k` on a sum, a unit, a date and a colour
  - F4: `system.copy` says "Copied", in one place. No setting
  - F6: `1,000 + 5`, `1'000`, `20k`, `2pi`, `0xff`, `255 to hex`, × and ÷. Numbers are read and written with the decimal sign of the region. Left out: the result back in the field, which was not in the task
  - H2: An input `"type": "command"`. With `quickOpen` and `"args": { "picker": "git.branches" }` it asks with a list
  - G1: Rows from JSON with Alfred's names, `${query}`, and a second list with `${from}`
  - D6: `${line}` in the `cmd` of a list is a problem that says what to write

## [2027-01-02] done | The website has a search, a page for problems and one for AI agents
- The search is a script and an index of our own, made by the build: pages, chapters, and rows of tables with a name. A chapter that more than five pages have, such as Changelog, is left out, as it leads nowhere in particular. The index is a script and not JSON, so that it can be read when the site is opened as files.
- "Something does not work" goes by what a user sees, not by part of the launcher.
- "For AI agents" is short and at the start of `llms.txt`, as an agent reads that first. It lists the entries that run code, which an agent has to show before it writes them.
- The foot of each page names the version that the site describes, as the site follows `main` and an installed launcher may be older.
- The three password managers among the sources of secrets are called experimental until each was used once with a real account.
- `devdocs/design.md` has only reasons that still hold; what the code or the reference says is gone from it.
- `AGENTS.md` and the skill for Spoons differ from the template: this repository is one Spoon with plugins, and the template's text led agents wrong.
- Finding: the seven fields that seemed to be missing for `quickOpen.style` are old names that moved to `chooser.*`.
- Each point of the reviews, and its result:
  - K1: The example of Profiles names the list `tabs`. A test checks each name of a list in the examples
  - K2, K3, K4, K8, K9, K11, K12, K13, K15, K19, K20, K21: Corrected on their pages and in the comments of `codicons`, `uv`, `files`, `workbench`. New tests: the plugin examples load, and the ids under "For keys and plugins of your own" exist
  - K5: `devdocs/design.md` has only reasons: 2778 words became 1608. The heading "From a text to what runs" stays, as ROADMAP names it
  - K6, K7: `docs/write/reference.md`
  - K10: not a fault. The seven "missing" fields of `quickOpen.style` are old names that moved to `chooser.*` (`MOVED` in `core/style.js`). `look.md` has a sentence that leads to the settings in use
  - K14: The README names Tasks, Snippets, Secrets and Profiles
  - K16: Chapter "Profiles" in `settings.md`
  - K17: "A command of your own" and "A text to paste" in `entries.md`. A test loads both examples
  - K18: "A command that opens a list" in `plugin.md`
  - K22: Chapter "Unlike in VS Code" in `reference.md`
  - K23: done elsewhere. The line on Reset Ranking is already gone from ROADMAP on `main`
  - L1: Copy buttons; a foot with edit, Markdown and report; a description and picture for shared links. The picture is `assets/settings.png`, as shared links show no SVG
  - L2: One search in the header of every page, no library. `tools/site/site.js` (browser) and `searchIndex` in `generate-site.js`. The index is 85 KB (25 KB zipped) and loads with the first use. `cmd+k` on every page, `/` too, but on Extensions `/` stays with the search there
  - L3: `docs/start/problems.md`, seven symptoms
  - L11: The foot names the version in `spoon.json` when the site was built
  - L12: Proton Pass, 1Password and Bitwarden are marked as experimental in the comment of `secrets`
  - M2: `docs/automate/agents.md`, and `llms.txt` begins with it. A new `settings.json` has one line that leads there
  - M3: Chapter "What runs code" on that page, from `RUN_ARGUMENTS` in `urlhandler.js`
  - M6: `AGENTS.md` and the skill say what holds here. They differ from the template on purpose (owner)
  - M9: Each page names its Markdown copy, and links in Markdown stay in Markdown
  - M10: "Off by default." in the Markdown list of extensions. "Off at first." was there already

## [2027-01-02] revisit | The prefix of Recent is `<` (owner, 0.181.0)

It was `recent `. `<` looks like an arrow back and is the counterpart of `>`. No other list used it. As with `>`, no space is needed after it.

## [2027-01-02] done | Kinds that count as another, a second action, and what runs
From the review of 2 January: G2, G3, F2, G6, H1, H4, H5, M1, and the decisions N4, N5 and N10.
- A kind counts as another one through the field `kinds` of the plugin that owns it. Under `cmd+k` the commands for the kind itself come first, then those of the other kind; one with the same title as an own one is left out.
- `enter` is allowed only with a condition that names the kind of row. Without one, return would do the same everywhere.
- The second action has no field of its own: it is a key entry for `cmd+enter`, so a person changes it as any key. The profiles like Raycast and like Alfred no longer bring their own.
- A command counts as used once it runs. The text in the field follows the same rule: a text that led only to a question that was left is not kept for the arrow up.
- A command can be stopped only if it says so (`cancellable`) and passes its `signal` on. Passing the signal to `cl.exec` by itself is not possible, as the kernel cannot tell which run a call belongs to.
- `status.json` has the mistakes as `Show Problems` has them. They can quote a wrong name or value from a file. What is typed into the launcher, and secrets, are not in it.
- Each point of the reviews, and its result:
  - G2: A plugin declares `kinds: { "<kind>": "<other kind>" }`. A number, a line of the shell count as a text, a project as a folder, a tab as an address. The lists of kinds that this makes unneeded are gone from 17 plugins
  - G3: `enter` in `keybindings.json` needs a condition that names the kind of row. It then says what return does, also for a click, `cmd+1` and `shift+return`. The line below the rows names the command. In a question and under `cmd+k` return stays as it was
  - F2: `cmd+return` is an ordinary key entry of the plugin that owns the kind. Reveal in Finder: file, folder, project, app. Paste or insert: number, colour, secret. Copy: emoji, snippet. The line below the rows shows it. In a question it is the answer (N4)
  - N5: A row counts as used when its command starts to run. `quickOpen.countUnfinished: true` gives the old way: one line of code and one of settings
  - G6: `quickOpen.selectAll` on `cmd+shift+a`: every row that is shown and that some command takes several of. It works in a question for several answers too. 3000 rows take 86 ms in Node with all plugins
  - H1: `Developer: Explain Key…` asks for a key and lists its entries, the first that counts at the top: runs, comes after another, a condition is not true (which one), or taken away by which file. Conditions on a row are shown and not judged, as no row is highlighted then
  - H5: "New File from Template 1/2" below the rows, or after the placeholder where there is no such line. Arguments that are given, optional or filled by what is in front are not counted. The last Yes or No is not counted
  - H4: `Show Running Commands…` lists what runs and since when, and stops a command that says it is `cancellable`. So far only `Make GIF…` and `Make Smaller…`. The sign is an hourglass in the menu bar after one second, and the menu has `Running…`
  - M1: `status.json` at each load: `loadedAt`, `version`, `problems`, `files` (which settings, keys and tasks count now, so an agent knows the profile), `plugins.on` and `plugins.off` with versions. It is in the `.gitignore` of the documentation

## [2027-01-02] done | Aliases take a text, entries are added from what is in front, and tasks replace shell.commands
From the review of 2 January (F1, F5, F7 to F10), and N3 and N14, which the owner accepted.
- `shell.commands` has ended: a task does the same, and can also be for a file or a text, have a key and an alias. `shell.lists` and `shell.run` stay. Tasks got no field for a window of output, as `shell.run` in a task gives it.
- A task that fails in the background says the last line of its error.
- Files opened with the launcher come first in the search for files. The count is the one that `ranking` keeps already; `ranking.getUsed` gives it to another plugin.
- Added entries are written by `settingswindow.set`, the only writer of the user's files, so comments and layout stay.
- `cmd+down`, `cmd+up` and `cmd+y` in Files are Finder's keys.
- Projects reads VS Code's list in `~/.vscode-shared/sharedStorage/state.vscdb`, behind the list. The menu in `storage.json` has only the latest folders, and is what shows when the file cannot be read. Places of older versions are not supported.
- Finding: the setting for the screen was there already, as `quickOpen.screen`.
- Each point of the reviews, and its result:
  - F1: Text after an alias goes to its command, as an argument or the typed text. The beginning of an alias finds its row
  - F5: `Add Quicklink…` and `Add Snippet…` take the page in front, a file, or the selected, copied or typed text, and write through `settingswindow.set`. Snippets go into `my.code-snippets`, or the first own file if there is another
  - F7: In a profile like Raycast, backspace in an empty field runs `quickOpen.back`, but not in the first list
  - F8, N14: `files.usedFirst` (on): files opened with the launcher come first in the search. The page of Files says what `state.json` keeps
  - F9: `cmd+down` goes into a folder, `cmd+up` to the folder around it. No shipped key had them
  - F10: `cmd+y` is Quick Look. Only the Alfred profile had it, for the same command, so its entry is gone
  - N3: `shell.commands` has ended, with a message. The page Shell Commands has a table for moving an entry by hand

## [2027-01-02] done | Nothing needs Raycast, and a typed text can be sent there
From the review of 2 January (I6, I7, I8, L6, L14).
- Script commands are a plugin of their own. In `plugins/raycast.js` they would need Raycast, and in `plugins/shell.js` they would be a second form of entry. `raycast.scriptDirectories` stays, for who wants Raycast to run them. Both read the files with `lib/scriptcommands.js`.
- The program in the first line of the file runs it, so a file need not be executable. A file without such a line does not run, and the launcher says so: Raycast does not document what it does then.
- An argument is one argument of the program, and no shell reads it. A password is asked for in the dialog of macOS. It is in no log, but other programs can see it while the script runs, as in Raycast.
- An empty optional argument is given as an empty text. Raycast does not document this.
- The script runs through `cl.exec` and not `shell.run`, which logs the whole command line when it fails, also a password.
- `arguments` of a deeplink is filled as JSON, so that a quote in a typed text stays in it.
- `scriptcommands.run` and `raycast.openWithText` are in `RUN_ARGUMENTS`, so `Copy Link` refuses them.
- Each point of the reviews, and its result:
  - I6, L6: `docs/start/coming-from.md`. Spotlight was checked against Apple's guide, the others against the reviews
  - I7: `fallbackText` and `arguments`, from Raycast's page on deeplinks
  - I8: `plugins/scriptcommands.js`, without refreshing in the background
  - L14: The table moved, and a test compares it with `lib/liketools.js`

## [2027-01-02] done | The website: recipes, keys, news, pictures and an index for agents

- New pages: Recipes (by hand, each loaded in a test), All default keys, What's new and All commands (made from the code). The extensions have a view Pictures, and their pages name their sources.
- `index.json` has the names for AI agents. Texts of the Spoons of others stay out of it, as they are data and not instructions.
- `docs/configure/requirements.md` is now a chapter of `docs/configure/entries.md`. The website sends the old address on. GitHub does not.
- One group Reference in the side bar. The style guide has no entry there.
- Long addresses break, so no page of the side bar is wider than a phone.
- Each point of the reviews, and its result:
  - L4: `docs/use/recipes.md`, ten recipes by goal. A test loads each one
  - L5: `keys.html`, all default keys, made from the plugins, for one sheet
  - L7: `news.html`, made from the changelogs and the releases
  - L8: The view Pictures on the page Extensions
  - L10: `commands.html`, made from the plugins
  - L15: The style guide is out of the side bar. Contributing links to it
  - L16: One group Reference with keys, lists, commands, settings and the options of `init.js`
  - L17, N9: "What a command requires" is a chapter of Your own entries. "How it works" is the last page of Use
  - M4: The page of each extension has a table of its sources, the kinds of their rows and the lists that show them
  - M5: `index.json`, one entry on each line, about 80 KB, so it is for searching and not for reading whole

## [2027-01-02] done | Batch 2 of the reviews is joined (0.182.0)
- `Show Running Commands…` also stops a person's task in the background, but not one in a terminal, nor one with a command of the launcher. `shell.run` has no title, so it is not in that list.
- A typed answer with `${` kept a hidden sign in a task that runs a command of the launcher or opens an address. Fixed.
- The page of all keys says a condition on the kind of a row in words.

## [2027-01-02] done | More of what was to see on screen is checked by script

- Without the screen: the question of Quit All but This and which apps it asks, the number of events, a reminder added and completed (and removed again), the newest screenshot, the notes. The last two were skipped on this Mac: no screenshot in the folder, and Hammerspoon may not control Notes.
- With real windows, after the dialog: Restart and Force Quit on Calculator, `cmd+.` with a PDF in Preview, a minimised window picked in Open Windows, an arrangement on one display, a screenshot pasted as a file.
- Once, Calculator was not in front 10 s after Restart. It did not happen again in seven tries, so nothing was changed.

## [2027-01-02] done | 38 more checks by script

- 13 without the screen, 16 on keys that run with real keys too, and 9 more with real keys or windows. 30 lines of "See it on screen" are gone, and 14 are shorter. Of the 60 that were guessed, the others need the settings window, a second app or an account.
- `Quit` picked from the commands asks for the app in front and shows no list of apps. The line to check said something else.
- Quick Look (`cmd+y`) was in front only after about six seconds in the checks. The program `qlmanage` takes that time.
- A check on a PDF selected in Finder ran on a file of the owner once: the plugin Applications was not loaded, so the launcher asked, and the list of recent files was open. The file was not changed. Now the command runs only when the launcher has the file of the check, and qpdf takes no other.
- The guard of the real keys waits a second for the window in TextEdit before it stops the run.

## [2027-01-02] decision | The roadmap is shorter (owner: "i think the roadmap should be cleaned up")
Ticked lines are gone from `ROADMAP.md`, ideas are grouped, and an item that waited only for the owner's eye is a line under "See it on screen" or "Read the documentation and the website".
- Finished, except for that look: Settings window (2026-12-29), One page for each plugin (2027-01-02), WiiM through its Spoon (0.115.0), The media stack through its Spoon (0.118.0), README and documentation after the recent changes.
- No longer listed as ideas, as they are decided against: a chat window of our own (owner, 2026-12-29: "should we just dispatch? … more in our spirit"), Dia, a speed test and `networkQuality`, a tool for regular expressions, suggested keybindings, the confetti tool of gradigit beside Raycast's.
- Left out from Raycast's built-in extensions: contacts (Hammerspoon 2 has no call for them), typing practice, MCP. What Raycast has and the launcher does not is in `docs/start/coming-from.md`.
- The pages of the plugins follow Raycast's store (owner: "maybe we should go a similar route"), but show no number of installs, as nothing counts them.
- `hs_interactive-gt` is a command registry whose `commands()` would fit a `{ list, pick }` entry of `spoons.methods`. Read, and not run.

## [2027-01-02] decision | The roadmap is sorted by kind of work (owner: "i dont have an overview anymore about what are checks, what are buildouts / extensions / fixes")
- The topics of `ROADMAP.md` are now Build, Fix, Decide and Check, with a table at the top. They were Core and Plugins. Each open question of the owner is a question there, with a proposal.
- "See it on screen" is one list by topic. Before, it was by date and in seven items. A line that was seen is deleted, as the log has what was built.
- "Checks by script in place of by eye" is done: what a script can see is in `tests/app/`, and the list has the rest.
- `devdocs/README.md` says what each page is for. `core-extensions.md` is gone, as its five parts are built: the reasons are in `design.md`, the rules in `docs/write/reference.md`, and the plan is in git.

## [2027-01-02] decision | The kernel is smaller: what is drawn has a file of its own, and doubled paths are one
Part J of the reviews of 2 January: J1 to J4, J6 and J9, with C9, C11, C17 and C25. `core/kernel.js` went from 2,509 to 2,334 lines.
- `core/view.js` has what is drawn of a level: each row, the line below the rows, the completion. It gets what it needs as arguments and changes nothing, so it is tested without a launcher. `quickOpen.footerCommands` is there too (N1).
- `core/running.js` has the commands that run now, and `core/checks.js` also says why a key does nothing.
- The launcher's own commands are one table, `controls`. An extension that calls one gets true, or false while no list waits for a key.
- One loop shows a list, a question and a confirmation. One function gives the keys of the open list, so `isSelecting` and the others work for rows and sections too.
- The value of an instant context key is in the context. What a key said last stays in `requires.js`, as it outlives a context.
- `tests/size.test.js` limits the kernel to 2,400 lines. The files of `core/` together are about 80 lines longer: the gain is a smaller middle, not less code.
- Left out: the list behind the panel of `cmd+k` keeps its old rows after an action that stays (C16). To put it together again costs a whole list at each letter in the panel.
- Each point of the reviews, and its result:
  - J1, J2, J3, J4, J9: built as proposed
  - J6: two of the three stores are one
  - C9: a condition that leads back to its own key finds no value there, and the list of commands stays
  - C11: a command without a title shows its id below the rows
  - C17: a condition such as `isSelecting` works for rows and sections too
  - C25: an extension that calls a key of the launcher gets an answer
  - C16: left out, and a line to see on screen

## [2027-01-02] done | The small helpers of the plugins are in lib/ once
From the review of 2 January (J10).
- `lib/paths.js` has the name, the folder and the short form of a path, `lib/failed.js` the first and the last line of an output, `lib/freepath.js` a free file name, `lib/tempfolder.js` temporary folders and `lib/wait.js` waiting. Quoting was in `lib/fill.js` already.
- Faults that the copies had: a row without a label for the disk `/`, the home folder in full in five plugins, one archive in place of two made at once, a smaller PDF that was announced and not made, a temporary folder left by Tasks, and two made by Screenshots.
- decision: `lib/` is for the shipped plugins and no public interface. `docs/write/plugin.md` tells authors to copy the helpers with the plugin.
- decision: a line of a changelog that begins with "No change for you" is on the page of its plugin and not on What's new.
- First and last line of an error stay as each plugin had them, as the programs put their message in different places.
- Each point of the reviews, and its result:
  - J10: 40 plugins use the shared helpers. The code is 25 lines shorter without comments: the gain is one place for each fix

## [2027-01-02] done | The website has a home page, and a launcher to try in the browser

- The home page is made from the chapters of the README, each up to its first heading of the third level, and from the code: extensions, recipes, tools and news. Nothing is written for it but its buttons and two headings.
- The README is shorter: its list of extensions is a sentence and a link.
- "Try it here" starts the real core in the page with made-up apps and files: one script of 205 KB compressed, loaded on the click. `tools/demo/` has the bundler, the made-up Mac, the window and the sums of `bc`.
- The window is plain HTML and not RichChooser's SVG, for phones and screen readers.
- A made-up Mac has to be truthful: one that says that every file exists makes a plugin look for a free name for ever.
- Each point of the reviews, and its result:
  - L18: the home page
  - L9: the launcher to try, in the built-in browser only. Safari, Firefox and a phone are not checked
  - L13: the list of extensions in the README is one sentence and a link

## [2027-01-02] done | A check without Hammerspoon, and smaller schemas
From the review of 2 January: M7, M8, J11, H8.
- `check.js` runs the kernel on a host that only reads files, so no rule is written twice. What a Spoon could bring is a warning: a name whose first part belongs to no plugin that is loaded, a choice such as a presenter, and what depends on a program.
- It tells these from the text of the message, as a problem has only a source and a message. A test has each form, so a changed message fails there.
- Loading a plugin runs its code. Those in the folder of the person's own launcher are loaded, as the launcher does that anyway. Those of another folder are loaded only with `--plugins`, and are named otherwise.
- The ids of the commands stand once in the schema of the settings, which is about half as large. The schemas stay at draft 7, which VS Code supports in full.
- A list cannot name its schema, so `keybindings.json` needs an entry in `json.schemas` of the editor. The launcher does not write that: it is the person's file.
- Each point of the reviews, and its result:
  - M7: `check.js`
  - M8, J11: the schema of the settings went from 180 KB to 96 KB
  - H8: `keybindings.schema.json`

## [2027-01-02] done | The findings of the reviews: batch 3 is joined (0.183.0)
The three batches are on `main`. What is left of the reviews is in `ROADMAP.md`: four small points under "Open decisions", and the rare faults under "Fix".

## [2027-01-02] decision | The four open questions after the reviews
The owner answered them one by one.
- Three of the four leftovers are built (0.184.0): H3, H9 and F12. The import from Raycast (I9) is not.
- RichChooser is the default: "yes, now". It was so already, as soon as its Spoon is loaded (`plugins/richchooser.js`, with a test). The question in the roadmap was out of date, so nothing changed.
- `check.js` loads the plugins of another folder only with `--plugins`, as it was built.
- The launcher to try stays on the home page.

## [2027-01-02] done | Show Problems in the settings window, a reload without your own extensions, and a result that is copied (0.184.0)
- `Show Problems` opens the page Problems of the settings window. Where the window cannot open, the mistakes are in an alert, as before.
- `Reload without Your Own Extensions` leaves out what is not shipped: the plugins in the folder, in `init.js` and of other Spoons. The mistakes that follow from that are not in an alert. A change in the settings window keeps it so, and `Reload` ends it.
- `shell.run` takes `"output": "copy"` and `"paste"`. A task uses it with the type `commandLayer`, so `tasks.json` has no field that VS Code does not know.

## [2027-01-02] done | Old branches and worktrees are gone
67 branches and 5 worktrees, all of them on `main` already. The list with their commits is in `tmp/cleanup-2027-01-02/`, which is not in git.

## [2027-01-02] decision | The switch from Hammerspoon 1 is done on this Mac (owner)

Hammerspoon 2 has replaced it here. The owner typed the symbols of the keyboard layer, and takes small faults as they come. The window mode, `F3`, the media keys, the menu bar and the home server were not gone through one by one, so a fault there can be an old one. What is left is in `ROADMAP.md`, "Clean up after Hammerspoon 1".

## [2027-01-02] finding | Quick Look opened behind the window in front

- `cmd+y` seemed to do nothing. `qlmanage` ran and had its window after 0.3 s, but behind: macOS does not let a program that was started in the background come forward. The six seconds in the checks were this, and not a slow program.
- `activate()` is refused for it, and Accessibility does not see its window. `setFrontmost(true)` works, so the host has `applications.bringToFront(name)`. It answers with what is in front, as macOS can say yes too early.
- Typing `notes` gives two rows named Notes, the app and the list. The row with the lock is in the list.

## [2027-01-02] decision | The overview of the extensions has no pictures
- Still pictures on the cards were tried and dropped, and the view Pictures went too: they all show the same launcher with a typed word, so they say little about what an extension does.
- The moving examples stay where a text explains them: on the page of each extension, and on the home page.

## [2027-01-02] done | Icons of websites, and tabs without Automation (0.185.0)
- Tabs, bookmarks and history of Chromium browsers show the icon of the website, from the browser's `Favicons` database: the latest 500 hosts, read at most once an hour, as files in a temporary folder. Without Full Disk Access they keep the icon of the browser.
- `lib/chromiumsession.js` reads the tabs from `Sessions/Session_*`, the versions 1 and 3. Another version is one line in the console, and the list leads to the setting Automation as before.
- The browser is still asked first, and the file is the second way, for when macOS refuses. The roadmap wanted the file first. But the file has only one profile, no private windows, and comes some seconds late, so it would make the list worse for everyone who allowed Automation.
- Going to a tab needs Automation in any case. Without it a pick opens the page in a new tab.
