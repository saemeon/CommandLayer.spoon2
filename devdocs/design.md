# Design

The contract between the kernel (`core/`, which the README calls the core) and its plugins. Reasons and
rejected options are in [log.md](log.md). Where this page
and `core/kernel.js` differ, the code wins and this page is corrected. The field lists are in
[Reference](#reference) at the end.

## Goal

A keyboard launcher for macOS on Hammerspoon 2. It keeps VS Code's vocabulary: commands run
by id, `when` clauses over context keys, `settings.json` and `keybindings.json`, pickers with
prefixes. It dispatches to tools that exist; a plugin has code of its own where no tool does the job.

It replaces the Lua launcher `CommandLayer.spoon` (Hammerspoon 1). Nothing of that code is
ported line by line.

## Layout

```
CommandLayer.spoon2/        the Spoon; only this folder is installed
  init.js  spoon.json
  core/                     the kernel; never touches `hs`: declaration.js reads a plugin, kernelsettings.js has the
                            launcher's own settings, checks.js looks for mistakes at the start, kernel.js does the rest
  host/                     everything that touches `hs`: chooser, hotkeys, tasks, files
  lib/                      helpers plugins import: the panel helper, the vendored fzf and jsonc-parser
  pages/                    the pages of the settings window and the start page
  plugins/                  one file per plugin
tests/                      Node tests of core/ and of plugins against a fake host
devdocs/                    this page, log.md, the list of features, and plans
```

A person's files are in `~/.config/Hammerspoon2/commandlayer/`: `settings.json`,
`keybindings.json`, `plugins/` and `sites/`. The Spoon has two properties of its own: `userDir`, and `plugins`,
a list of declarations or `(cl) => declaration` that `init.js` gives. They load after the files.

## Concepts

| Concept | Meaning |
|---|---|
| Catalog | All items that the sources give. A word for the pages; the code has no object for it. |
| Item | A thing with a `kind`: app, folder, window, number, command. Every row is an item. |
| Condition | A `when` clause: a test of the context that decides if something is offered. |
| Requirement | A clause in `requires`: it must hold before a command runs, and some can be made true. |
| Kind | What sort of item it is: a word that the plugin chooses, and that an argument accepts. |
| Command | Something the launcher can do, run by id, with declared arguments. |
| Action | A command offered for an item, because an argument accepts it. Not a type of its own. What Hammerspoon calls an action, an entry of a Spoon's `bindings`, is a row here that runs `spoons.run`. |
| Method | A function that code calls: on `cl`, on a Spoon, on `hs`. |
| Source | One function that returns rows. |
| Picker | A list you open, called a list in the pages for users: a title, a prefix, the sources that feed it, sections. Pure data. |
| Context | What is in front when the launcher opens, as keys. |
| Plugin | One file that declares the above. |

## Plugin

One file whose export is a declaration with VS Code's field names, plus `sources`. Code is
only in `run`, in source functions and in context getters.

```js
module.exports = (cl) => ({
  name: "git",
  configuration: { cloneRoots: { type: "array", default: [], description: "..." } },
  commands: [{
    id: "git.clone", title: "Clone Repository…", category: "Git",
    args: { repo: { pick: "github.repos" }, into: { kind: "folder" } },
    run: ({ repo, into }) => cl.exec("gh", ["repo", "clone", repo.id], { cwd: into.path }),
  }],
  sources: { "github.repos": { mode: "search", rows: searchRepos } },
  pickers: [],
  keybindings: [],
  context: {},
})
```

## Commands on items

A command argument says which items it accepts: a `kind`, or a `when` clause such as
`viewItem == 'folder' && gitRepository`. From that one declaration the kernel derives both
ways in:

- `cmd+k` on a matching row offers the command, with the row given. Commands that name the kind come before those
  that take any row, such as Set Keybinding. This also holds for a row
  of a question; a plain answer has no actions.
- Picked from the palette, the command asks for the item.

Any plugin can add commands for another plugin's kinds, and add kinds.

## The argument loop

For each missing argument the kernel tries, in order:

1. A value that was given: a keybinding's `args`, or the row `cmd+k` was pressed on. A key in the
   open launcher gives the highlighted row. When the argument takes its kind but not this row, the
   command is refused: the current item is never taken in its place.
2. The typed text, if the argument takes it.
3. The current item from context (`current`), when the command runs by id. Picked from a list, only with `preferCurrent`.
4. Nothing, if the argument is `optional`.
5. A picker that asks.

Escape steps back one argument and leaves from the first. A command may ask for
confirmation as a last step. In code this is one `async` loop. The picked row and the typed text
fill one argument each, also when a question is asked again after No.

An error in `options` or `confirm` is an alert, as one in `run` is, and nothing runs. An error in
`validate` is the reason that stands under the field.

## Sources

```js
rows(query, ctx, signal, given)  // returns an array, or a promise of one
```

- `mode: "list"`: asked once for each level; the kernel filters the rows as you type.
- `mode: "search"`: asked on each keystroke; the earlier call is cancelled through `signal`.
- `mode: "actions"`: asked, without a wait, for the actions of one item (`given.item`); they come
  before the commands that take it. No shipped plugin has one now: a command with `first: true` is enough.
- `cl.invalidate(name)`: the rows changed. If an open picker shows the source, the kernel
  asks again and redraws, and keeps the highlighted row.

`invalidate` covers late rows (calculator, app menus), live rows (processes) and panel state.

## Pickers

A picker is data, accepted in the same shape from a plugin's `pickers` and from
`settings.json`. A plugin ships its own; settings change one (prefix, sections, off) or add
one. Rows join a picker by naming it.

## Context

A plugin declares keys, each with a getter that returns a value or a promise, and an optional
`when`. Each open has its own context. A key is computed when a `when` or a source
first reads it, which can be after the chooser shows, and is then kept for that open. A key that resolves late invalidates
the sources that use it.

## `when`

VS Code's syntax over context keys: `==`, `!=`, `=~`, `!`, `&&`, `||`, parentheses, a bare
key, `in`, `not in`, and numeric comparison. A word after `==` or `!=` is a text, with or without quotes. `=~` takes a JavaScript regular expression.

## Settings and keybindings

- `settings.json` and `keybindings.json` are JSON with comments, in VS Code's shape:
  flat `"<plugin>.<key>"` settings, and `{ key, command, args, when }` bindings.
- The launcher reads them, reports mistakes in one alert, and reloads on save. Only the
  settings window writes them, when a person changes something in it: comments and layout stay, and a file with a mistake is not written. A generated JSON Schema gives completion in an editor.
- `global: true` marks a chord that works while the launcher is closed. Chords inside a
  picker are active while one is open.
- A key can be a chord and the letters or digits pressed after it, `"ctrl+alt+k m p"`, always
  with `global: true`. Only the first chord is bound. It opens the guide: the keys that can
  follow, drawn by the presenter that `quickOpen.guidePresenter` names (`keyPanel`). A key with
  more keys behind it leads to those, and back comes to the keys before. No letter is a hotkey
  until the guide is open. `quickOpen.keyGroups` names a key that more keys follow, and
  `quickOpen.guideDelay` is the wait before the guide is drawn. A chord that runs a command itself cannot start a sequence.
- A key can be a modifier by itself: `shift shift` for a double tap, as VS Code writes it, and `cmd` or `rightcmd` for one
  tap, which VS Code does not have. `core/taps.js` finds it in the modifiers that are held, and `host/taps.js` listens for them, only
  while such a key is set. `kernel.chords()` gives these as `taps`, with and without `global`. It is known once the
  modifier is let go, so a command with `released` hears that at once.
- The key of the launcher is a keybinding, `quickOpen` with `global`; `alt+space` ships. The Spoon also exports one action, `enter`; a hotkey for it in `init.js` replaces the shipped key.

## Matching and ranking

Matching is the kernel's (`core/match.js`): the vendored JavaScript port of fzf, synchronous, and `words` after VS Code. Accents and capitals are taken out of both sides first. When a list finds nothing and no source is still busy, `guess` allows typing mistakes; the text commands follow those rows. A title is also found by the words that mean the same as one in it (`core/synonyms.js`, `quickOpen.synonyms`), for every row of every plugin. The order is a ranker's.
A plugin brings one with `rankers`, and `quickOpen.ranker` chooses it; empty, or without the plugin, the better match comes first.

| Member of a ranker | Meaning |
|---|---|
| `rank(found, text)` | Returns the entries `{ row, key, score }` in order. They come with the best match first; `score` is 1 for the best, and 0 for all with no text. An entry may have a `section`, the heading of its row, as long as the rows of a section are together; a list whose rows have sections of their own keeps those. Called for every key typed, so it has to be quick. |
| `picked(key, text)` | Optional: a row was picked. `text` is empty when the row was not found by it. |
| `forget(key)` | Optional: forgets a row, or every row without a key. |
| `save()`, `load(saved)` | Optional: what the ranker keeps, as JSON. The kernel writes it to `state.json` under the ranker's name and never reads it. `load` gets `undefined` at first. |
| `displayName` | Optional: its name for a person. |

A ranker keeps its own numbers and has to bound them. It draws nothing and adds no rows: a row it leaves out comes last. One that
fails is a problem shown. It is not asked about an untyped list with `order: "given"`, a view, or the rows that a search source returns.
The shipped one is `plugins/ranking.js`: for each row, and for each short text and row, a count, a faded sum and the number of the last pick.

## From a text to what runs

| Step | Typed | Spoken |
|---|---|---|
| Input | the presenter's field | the Spoon VoiceInput gives a text and its other guesses |
| Match | `core/match.js`, for each key typed | the commands in `voice.matchers`, in their order, once |
| Order | the ranker | the matcher itself, best row first |
| Decide | always the list | one row with `certain` runs, anything else is a list |
| Pick | return, `cmd+1` | the same rows by their number; `quickOpen.accept` with `{ index }`, from 0 |

A matcher for a sentence is a command that gets `{ text, guesses }` and returns `{ rows, certain }` or nothing; the first that finds rows ends the search. It gets the sentence as it was said and prepares it itself: the name match leaves small words out, and the language model needs all of them. Only "continue" at the end is taken off before, as it says what comes afterwards. `lib/sentence.js` has this flow and knows neither where the text came from nor how a matcher works; `lib/spoken.js` has the matchers for names and prefixes. When none finds a row, the search opens, for spoken text without the small words.

The two sides have a matcher each, since they answer different questions: the search orders what a person looks at, and the name match says which single row may run unseen (`devdocs/log.md`, 2026-12-30).

## Panels

A plugin describes a state that is shown and changed in its field `panel`, with items of the
types `status`, `toggle`, `choice`, `stepper`, `action`, `sub`, `each`, `group` and `from`. The
kernel lets `lib/panel.js` turn it into ordinary commands, sources and pickers beside the
plugin's own, and knows nothing more of it. So a plugin that cannot load our files, such as one
that a Spoon brings, has panels too.

## The presenter

What draws the picker is replaceable. One presenter is active for the whole launcher, chosen
by the setting `quickOpen.presenter`; `richChooser` is the default, set by its plugin. The host's chooser takes over
while the chosen one is not available, and, with a problem shown, when it is missing or fails. A plugin that supplies rows
does not know how they are drawn. Every presenter comes with a plugin,
the shipped ones too: `chooser`, `richchooser` and `keypanel`; what is drawn stays in `host/`. The kernel decides which rows there are and in what order;
a presenter draws exactly those rows.

A plugin that wants its own surface needs no presenter. A command can open another picker
(a row with `picker`, or a question). A command with the default `after: "close"` runs after
the launcher has closed, so its `run` can open a window of its own through a host service;
the app in front gets the focus back a moment later, which is why `plugins/system.js` waits
0.1 seconds before it presses keys.

## Other Spoons

`plugins/spoons.js` reads the `bindings` of every loaded Spoon and offers each action as a
row, in the forms `hs.spoons` takes: a plain function, or an object with `pressed` or
`released`. An action without a `message` is shown by its name as words. Its
`icon` and `keywords` are read too; Hammerspoon ignores them. `spoons.call` runs
any method of a Spoon by name. What either returns is waited for, so a promise that fails
gives an alert.

A Spoon without `bindings` gets rows through the setting `spoons.methods`. An entry is one of:

| Entry | Row |
|---|---|
| `{ title, spoon, method, args }` | Calls the method with `args`. |
| the same with `${query}` in `args`, also inside a list or an object | Asks for text first. An argument that is only `${query}` is the text, or a number with `type: "number"`. |
| `{ title, spoon, list, pick, args }` | Calls `list()`, shows what it returns, and calls `pick` with the value picked, then `args`. An element is a text, a number, or an object with `text`, `subText`, `value` (the chooser's shape) or `name`, `doc`; without `value` the element itself is the value. |

A Spoon can bring a whole plugin in its field `commandLayer`: a declaration, or a function that
gets `cl`. A list of these brings several, each with its own name, `cl`, settings and switch, and
a mistake in one does not reach the others. `init.js` hands these to `kernel.start()` at each load, after all other plugins, and
loads again when a Spoon was loaded later. Nothing replaces anything: a name that is used twice
is a problem shown, and the first one keeps it.

| How far | What the Spoon does for it |
|---|---|
| Its actions are rows | Nothing: Hammerspoon's `bindings` |
| with an icon and other words | `icon` and `keywords` in a binding |
| Lists, prefixes, settings, keys, rankers | `commandLayer` |
| One method as a row | Nothing: the person's setting `spoons.methods` |
| Its texts, numbers and switches are settings | Nothing: `spoons.<Spoon>.<property>`, for each property that can be written. A name like a password, a token or a key is left out, as defaults are written into the schema |

Its other methods are not read, as nothing says what they are for.

A part that would be of use on a hotkey, without the launcher, is written without `cl`, in a new plugin
and in an old one when it is changed (`docs/writing-plugins.md`, "From a plugin to a Spoon").

Before a plugin is written, look for a Spoon that does the job: `devdocs/log.md`, "Spoons
worth using", and https://github.com/hugoh/awesome-hs2. Route to a Spoon when it saves real work: state it
keeps, a window it draws, a protocol it speaks. Dispatch is written as a plugin here, also at 100 lines or more, since it can then fit this
setup and another Spoon is one more thing to install, to keep up to date and to trust. What
is not written again is logic that a Spoon already has. A specific plugin is written only
where rows or state are wanted.

## Not in v2

Profiles, and matchers for typed text that a plugin brings.
