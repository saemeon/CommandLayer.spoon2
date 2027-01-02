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
and in an old one when it is changed (`docs/plugins.md`, "From a plugin to a Spoon").

Before a plugin is written, look for a Spoon that does the job: `devdocs/log.md`, "Spoons
worth using", and https://github.com/hugoh/awesome-hs2. Route to a Spoon when it saves real work: state it
keeps, a window it draws, a protocol it speaks. Dispatch is written as a plugin here, also at 100 lines or more, since it can then fit this
setup and another Spoon is one more thing to install, to keep up to date and to trust. What
is not written again is logic that a Spoon already has. A specific plugin is written only
where rows or state are wanted.

## Not in v2

Profiles, and matchers for typed text that a plugin brings.

## Reference

A plugin is written against this section. Where it differs from `core/kernel.js`, the code is right and this page has a
mistake. A plugin that needs Hammerspoon adds its own `host/services/<name>.js`. A change to this section is a `decision`
entry in `devdocs/log.md`.

What `core/kernel.js` accepts. `plugins/apps.js` with `tests/apps.test.js` is the model plugin.

### Plugin file

`plugins/<name>.js` exports `(cl) => declaration`. A field the kernel does not know, in the
declaration or in a command, an argument, a source or a picker, is a problem shown: put the
parts of a helper's result in by name, not with `...`. A helper the tests need is added with
`module.exports = Object.assign(plugin, { helper })`. A shipped plugin never touches `hs`; it
reaches the world through `cl`. A person's own may call `hs`.

| Field | Meaning |
|---|---|
| `name` | The plugin's name. Every command id and source name is `name` or starts with `name.`. |
| `configuration` | `{ "<key>": declaration }`; the setting is `"<name>.<key>"`. See "Settings of a plugin" below. |
| `configurationDefaults` | `{ "<setting>": value }`: another default for a declared setting. With `"<name>.enabled": false` for itself, a plugin ships switched off and is not loaded until the person switches it on. |
| `endedSettings` | `{ "<setting>": "what took its place" }`: a setting that there was. A person who still has it reads the text as a problem. |
| `files` | `{ "<key>": { file, path, title, schema, isReadOnly, shownWith, … } }`: a list or an object that the person keeps in a file of its own, such as `tasks.json`, with the same words of JSON Schema as a setting. The settings window draws it on the plugin's page and writes it there, at `path` in `file`. `schema` names a file that the launcher writes for an editor, beside a file that there is. With `isReadOnly` it is only shown, and `file` can be anywhere; `shownWith` names a setting that has to be on. The plugin reads the file itself. |
| `needed` | `true` for a plugin that cannot be off, as the launcher or its settings could not be opened without it. It has no `"<name>.enabled"`. |
| `typedKind` | The kind of item that typed text is, for `quickOpen.sendText`. `workbench` says `"text"`, and the first plugin with one counts. |
| `commands` | A list of commands. |
| `sources` | `{ "<name>": source }`. |
| `displayName`, `description` | Its name for a person and a few sentences on what it does and which tool does the work, for the settings window and the schema. |
| `pickers` | A list of pickers. |
| `panel` | A state that is shown and changed. See [Panel](#panel). |
| `keybindings` | `{ key, command, args, when, global }` entries, shipped defaults. |
| `context` | `{ key: getter }` or `{ key: { get, when, item, title, command, args, hint, instant } }`. The last five are for `requires`: what to call the key, the command that changes what it reports, its arguments, what the person can do themself, and `instant: true` when `get` answers at once, without a promise. |
| `links` | `{ "<word>": "https://…" }`: the pages of the tools its texts name. The settings window makes the word a link where it is first. |
| `requires` | A list of conditions that every command of the plugin has, such as `["ripgrepInstalled"]`. See [What a command requires](#what-a-command-requires). |
| `presenters` | `{ "<name>": presenter }`, see "Presenter" below. A second one with the same name takes the place of the first and is a problem shown, unless it has `replaces: true`; the same holds for a ranker and a picker. The plugin of the one the kernel falls back on has no switch. |
| `rankers` | `{ "<name>": ranker }`, see "Matching and ranking" above. Experimental. |
| `presets` | `[{ title, settings: { "<key>": value } }]`: settings that go together. The settings window shows them as a table, where a button sets a row. |
| `previews` | `{ "<kind>": (row) => content }`: what is in a row of that kind, or a promise of it: `{ text }`, `{ image: path }` or `{ icon }`; nothing for no preview. Experimental, asked for only while `quickOpen.preview` is on. |
| `iconThemes` | `{ "<name>": (icon) => icon or undefined }`, see the icons paragraph below. |
| `theme` | `() => theme`: which theme the launcher has, as a name, `{ dark, light }` or `{ extends, colors }`. `richchooser` brings it from its settings. The first plugin with one keeps it, and a second is a problem shown. |
| `picked` | `({ command, args, row }) => {}`: called when a picked row runs a command, with every argument known, just before it runs. Not for keys, nor for `cl.executeCommand`. |
| `dispose` | Called when the plugin is unloaded (a reload, a stop). |

### What a command requires

`requires` of a command is a list of conditions over context keys (`core/requires.js`). The setting `<command>.requires` stands for what the plugin declares, as each person has a network and devices of their own. The kernel makes them true after the arguments are known and before `run`, however the command is run. When one cannot be met, the command does not run, and neither do the steps after it in `runCommands`.

A context key reports, and a command acts, as in VS Code. So a key has no setter: it names the command that changes it. `key` runs that command with the key's `args`; `key == 'text'` adds the text of the condition as the argument `value`, which the command has to have. `a && b` is two conditions. The key has to report the same word as the command takes. Any other condition is only checked. The key is read anew before, and every second after, until the condition holds or 30 seconds are over. A key with no value after five seconds is not met, also under `!`. Two commands that change one key do it one after the other; when both want the same and the first fails, the second fails with it. After a wait, all conditions are looked at once more.

The command that changes a key meets its own conditions first, without those on keys that are being changed already, so that no circle arises. Its `when` is not looked at. What it says when it fails reaches the person once, with the name of the key. A command that waits and is picked again still runs once, and it counts as used only when it runs.

A program is a context key too:

```js
context: { ripgrepInstalled: { title: "ripgrep", instant: true, get: () => cl.host.hasProgram("rg"), hint: "brew install ripgrep" } },
requires: ["ripgrepInstalled"],
```

A condition whose keys are all `instant`, with no `command`, is judged while a list is drawn. A command for which it does not hold comes last and says what it needs. It is judged again when the command runs, before any argument is asked for, and the person reads the `hint`. The launcher reads such a key once for each opening. `requires` of a plugin comes before that of its command, and no setting takes it away. An instant key with a `hint` that the plugin declares and does not require is shown in the settings window as something it can use.

### Settings of a plugin

A setting is declared once, in `configuration`, and read with `cl.setting("<key>")`. Four things come from the declaration, and nothing else knows the setting:

1. the check of `settings.json` when it is loaded (`core/schema.js`)
2. the page of the plugin in the settings window, with a control for each setting
3. the check of a change made there, by the same code as the file
4. `settings.schema.json`, with which an editor completes and checks the file

The words are those of JSON Schema with VS Code's additions. Only `type` is needed. What the window draws:

| Declaration | Control |
|---|---|
| `type: "boolean"` | a switch |
| `type: "string"` | a text field; with `editPresentation: "multilineText"` a larger one |
| `type: "string"` with `secret: true` | whether it is set, with buttons to set and remove it. See "Secret settings" below |
| `type: "number"` or `"integer"` | a number field; with `null` in a list of types it can be empty |
| `enum` | a menu; `enumItemLabels` name the choices, `enumDescriptions` say what each does |
| `format: "color-hex"` | a colour field with its opacity |
| `format: "command"` | a search for a command; the value is its id |
| `format: "when"` | a text field, with a menu of the context keys |
| `type: "array"`, `items` with a plain `type` | the values as rows, and a field for one more; with an `enum` in `items` a menu |
| `type: "array"`, `items` with `properties` | an entry as a row that opens into a form; the first property is its name. When that one is an `enum`, a menu adds an entry |
| `type: "array"`, `items: { format: "command" }` | a list of commands in an order, each found by a search. With `properties` in `items` an entry can be `{ command, title, args }`; `lines: true` allows `"-"` between them |
| `type: "object"` with `properties` | each property as a setting of its own |
| `type: "object"` with `additionalProperties` | names of the person's own, each with its value or its form |
| anything else | the value, and a button that opens the file |

What limits a value: `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `minLength`, `maxLength`, `pattern` with `patternErrorMessage`, `required`, `additionalProperties: false`, `minItems`, `maxItems`, `uniqueItems`, and every `format` that VS Code checks (`uri`, `date`, `time`, `email`, `regex`, …).

What says more to a person: `description`, one or two sentences on what the setting does; `order`, where what has one comes first; `deprecationMessage`, shown when the file has the setting, which is hidden otherwise. A setting of the kernel itself has a `category`, its page in the settings window; a plugin's settings are on the page of the plugin, and one with a `category` (`General`, `Search`, `Appearance` or `Keybindings`) is on that page too while the plugin is on. Another `category`, such as `Voice`, is a page beside these, which shows the page of the plugin once what the plugin `requires` is there.

- The name in the window is made from the key: `cloneRoots` is "Clone Roots". There is no field for another name.
- `default` is what `cl.setting` gives while the file says nothing. One that does not fit its own declaration is a problem of the plugin.
- A wrong property in the file is left out, and so is a wrong entry of a list as a whole. A plugin reads only values that fit and checks nothing itself.
- A word that is not known here still reaches the schema for an editor.
- Every plugin has the setting `"<name>.enabled"`, unless it says `needed: true`.
- Settings apply at once: read one when it is used, not when the plugin loads.

**Secret settings.** `token: { type: "string", secret: true, description: "…" }` is a setting whose value is in the macOS Keychain and in no file. `plugins/todoist.js` uses one, through `lib/account.js`.

- The kernel adds the commands `<plugin>.setToken`, "Set Token…", and `<plugin>.removeToken`, "Remove Token", named after the key. A plugin that has a command with such an id is a problem shown.
- The plugin reads it with `await cl.secrets.get("token")` when it needs it, and gets `undefined` while it is not set. `cl.setting` never gives it.
- A value in `settings.json` is a problem shown that does not repeat it, and the schema for an editor allows none. A file that does not parse is reported without the text at which it stopped.
- It is a setting of its own: a secret inside a list or an object, with another type or with a `default`, is a problem of the plugin.
- `host.secrets` keeps it with `hs.keychain`, under the service `CommandLayer` and the account `<plugin>.<key>`. macOS's own dialog asks for it (`display dialog … with hidden answer`), and the value comes back as the output of `osascript`, never as an argument.
- This hides it from other apps, from files and from the screen, not from code: every Spoon and plugin that is loaded can read what Hammerspoon keeps in the Keychain. `cl.secrets` gives a plugin its own settings only, which is order and not protection.

A setting with a list of entries (`plugins/quicklinks.js` is a real one):

```js
configuration: {
    links: {
        type: "array", default: [], description: "Your own links.",
        items: {
            type: "object", required: ["title", "url"], additionalProperties: false,
            properties: {
                title: { type: "string", description: "The name of the row." },
                url: { type: "string", format: "uri", description: "Its address." },
            },
        },
    },
},
```

How the window works: the plugin `settingswindow` collects what is declared and what the files say into one object (`state()`), and the page `pages/settings.html` draws it. A change goes back as a message such as `{ do: "set", key, value }`. The plugin checks it, `lib/jsoncedit.js` writes only that value into the text of the file, and the launcher loads the file as after any other save. A value that is the default is taken out of the file. A change is refused, with the reason, when the file has a mistake or is newer than what the page shows. The fields of a list are declared in `core/pickers.js` in the same words and drawn by the same controls.

### `cl`

| Member | Meaning |
|---|---|
| `cl.exec(command, args, { cwd, input, signal, env })` | Runs a program. Resolves with `{ code, stdout, stderr }` and never rejects. A name without `/` is found on the PATH with Homebrew's folders. |
| `cl.setting(key)` | The plugin's own setting, or `"<other>.<key>"`. Read it when used: while a plugin loads it gives nothing. |
| `cl.secrets.get(key)` | A promise of the plugin's own secret setting, or of `undefined`. Rejects for a setting that is not declared as secret, and when the Keychain cannot be read. |
| `cl.invalidate(source)` | The source's rows changed; an open picker that shows it asks again. Without a name, every source of the plugin. |
| `cl.executeCommand(id, args)` | Runs a command; resolves with what `run` returned. |
| `cl.alert(text)`, `cl.log(level, text)` | An alert on screen; a line in the console (`"error"` or `"info"`), with the plugin's name before the text. |
| `cl.setContext(key, value)` | Sets a context key that has no getter. |
| `cl.contextValue(ctx, key)` | A promise of a context key's value, for a `run` that reads a key whose getter takes time. `ctx[key]` gives `undefined` while it is pending. |
| `cl.theme()` | The theme of the launcher, `{ extends, colors }`: what the plugin with `theme` says, `Amber` without one, and over it the colours of `quickOpen.style` in the words of a theme (`core/theme.js`). It is the same as `view.theme`, so whoever follows it has the colours of the list. Read it when something opens. |
| `cl.problem(message)` | Reports a mistake in a person's file; shown with the others. |
| `cl.getCommands()`, `cl.getPickers()`, `cl.getSources()`, `cl.getPlugins()`, `cl.getKeybindings()`, `cl.getRemovedKeybindings()`, `cl.getProblems()`, `cl.isOpen()` | What is registered now. `getCommands` and `getPickers` give the whole declarations (a command's `prefix`, `title`, `when`, `icon`), pickers with the person's settings applied. `getPlugins` gives each plugin's `name`, `displayName`, `description`, `links`, `requires` (a list of `{ title, hint, met, optional }` for its instant keys, looked up at the call) and the names and titles of its `pickers`, also when the plugin or a picker is off. |
| `cl.getStates()`, `cl.readStates()`, `cl.ensure(clauses)` | Experimental. The context keys with a `command` or a `hint`: `{ key, title, command, args, hint, value, isChanging }`, where `value` is what was read last; reads them all; and makes conditions true, resolving with whether they are. |
| `cl.getConfiguration()` | Every setting by key, those of plugins that are off too: `{ key, value, modified, type, default, enum, description }`. `modified`: `settings.json` sets it. |
| `cl.getPresenters()` | What can draw a list: `{ name, plugin, isActive, picture(appearance) }`, `picture` only where the presenter has it. |
| `cl.getRows(source)` | A promise of the rows a `"list"` source gives now, before any `when` is read. |
| `cl.getContextKeys()` | The names of the context keys, without those of a row (`item`). Read a value with `cl.contextValue(ctx, key)`. |
| `cl.getPerformance()`, `cl.resetPerformance()` | How long each source and context key took: `{ name, count, total, max, last, median, p90 }` in milliseconds, the longest `max` first. |
| `cl.getLogLevels()`, `cl.getLogLevel()`, `cl.setLogLevel(level)` | How much reaches the console: `off`, `error` or `info`. Until Hammerspoon 2 reloads. |
| `cl.host` | The host's services, below. |

### Host services

`host/index.js` and one file per service in `host/services/`, each `(host) => ({ name: service })`.
A service returns plain data, never an `hs` object. A plugin that needs more adds a file there,
checks every `hs.*` call against `types/hammerspoon.d.ts`, and gives the tests a fake through
`setup(plugins, { services })`.

| Service | Meaning |
|---|---|
| `host.exec`, `host.alert`, `host.log`, `host.now()` | As on `cl`. |
| `host.home`, `host.expand(path)` | The home folder; `~` expanded. |
| `host.version` | The version of the Spoon. |
| `host.fs.read(path)`, `.exists`, `.isDirectory`, `.list`, `.modified` | Files, synchronous. `read` gives `null` for a missing file. A symbolic link is followed. |
| `host.userDir()`, `host.readUserFile(name)`, `host.writeUserFile(name, text)` | The person's folder. |
| `host.open(target, { bundle, application, reveal, text })` | `/usr/bin/open`; `target` is a path, a URL or a list. Resolves with `{ code, stdout, stderr }`. |
| `host.clipboard.read()`, `.write(text)`, `.writePrivate(text)`, `.writeFiles(paths)`, `.writeForms(forms)`, `.writeData(base64, type)`, `.readHTML()` | The clipboard as text, and files as Finder copies them. `writePrivate` sets the marker of nspasteboard.org, and the context key `clipboard` is unset for it. `writeForms` writes one copy in several forms, `{ type: text }`, and `writeData` bytes such as a picture. `readHTML` gives the formatted form or `null`; ask the context key `clipboard` first, which is unset for a private copy. |
| `host.network.localAddress()` | The IP address on the interface that leads to the internet, or `null`. |
| `host.ejectable()` | `{ path, name, isLocal, size }` of each volume that can be ejected. |
| `host.notifications.close()` | Closes the notifications on screen through accessibility, by their action Close or Clear All only, and answers `{ closed, left }`. |
| `host.largeType.show(text)`, `.hide()` | A text in large letters over the screen, until a click or escape. |
| `host.applications.running()`, `.frontmost()` | `{ id, name, pid, path, hidden }`; `id` is the bundle id. |
| `host.applications.launchOrFocus(id)`, `.hide(id)`, `.quit(id)`, `.forceQuit(id)`, `.isRunning(id)` | By bundle id. |
| `host.env(name)`, `host.keyStroke(modifiers, key)`, `host.lockScreen()` | An environment variable of the app; a key pressed in the app that has focus; the lock. |
| `host.windows.list(source)`, `.focused()` | `{ id, title, app, appId, minimized, frame, screen, display }`; `screen` is the usable area of the window's screen, and `display` its `{ id, name }`. The source `recent` (default) has minimised windows and other Spaces, last used first. `focused` is null for Finder's desktop. |
| `host.windows.get(id)` | The same for one window as it is now, `null` when it is gone. |
| `host.windows.displays()` | The connected displays as `{ id, name, screen }`. |
| `host.windows.remember(id, place)`, `.remembered(id)` | Where a window was, for Restore: the last 200, in memory, kept over a reload of the files. |
| `host.windows.observe()`, `.unobserve()` | Lets `recent` know who gets focus. |
| `host.power.prevent(display)`, `.allow()` | Holds the Mac awake through Hammerspoon. `.remember(until)`, `.forget()` and `.remembered()` carry it over a reload of the config. |
| `host.heldModifiers()` | The modifier keys that are down now. |
| `host.windows.focus(id)`, `.close`, `.minimize`, `.unminimize`, `.toggleFullScreen`, `.setFrame(id, frame, seconds)`, `.moveToNextScreen` | By window id. |
| `host.menus.items(id)`, `.activate(id)`, `.select(id, path)` | An app's menu tree as `{ title, enabled, shortcut, items }`, without separators; `items` blocks while the app answers. |
| `host.spoons.list()`, `.run(name, action)`, `.call(name, method, args)` | The loaded Spoons as `{ name, actions: [{ name, message }] }`; `run` and `call` answer `{ found, value, error }`. `.texts(name, property)` gives the texts a Spoon holds by name as `{ name, text }`, without `text` for one that a function gives; `.text(name, property, key)` answers like `call` and calls that function. |
| `host.permissions.list()`, `.request(id)` | What macOS lets Hammerspoon do, as `{ id, title, description, granted }`; no `granted` where macOS does not tell. The title of `accessibility` is the name that this version of macOS gives it. |
| `host.settingsWindow`, `host.welcomeWindow`, `host.formWindow` | A window with a page of `pages/`: `connect(handler)`, `disconnect(handler)`, `open(closed)`, `close()`. The page sends JSON to the handler. |
| `host.secrets.get(key)`, `.keys()`, `.ask(key, title, description)`, `.delete(key)` | Secret settings by `<plugin>.<key>`. `get` is a promise, `keys` names those that are set, `ask` shows the dialog and resolves with whether one was saved. A plugin uses `cl.secrets`; this is for the kernel and the settings window. |
| `host.openers(target)` | The apps that open a path or URL as `{ path, name, isDefault }`. |
| `host.selection.read()` | The text selected in the app in front, through macOS's accessibility interface; `null` for none, a password field or while Secure Input is on. |
| `host.openDocument()` | The path of the file in the window in front, which its app gives as `AXDocument`; `null` for none, a folder, a web address, or an app that does not answer within 0.1 seconds. |
| `host.fileDialog.isOpen()`, `.pathField()`, `.type(text)` | Whether an Open or Save dialog of macOS is in front; the text in its field Go to the Folder, `null` while that field has no focus; types a text where the focus is. |
| `host.ambient.clipboardText(privateTypes)`, `.clipboardContent(privateTypes)`, `.online()`, `.stopWatching()` | The clipboard as text, `null` for a private copy, whose text is never read; the same as `{ kind, text }`, where `kind` is `text`, `private`, `files`, `other`, `empty` or `changing` (another copy came in between); whether there is a route to the internet, a promise until macOS has reported once. |
| `host.secureInput()` | `{ app }` while Secure Input is on, else `null`. Ask it at the moment of a key press: the context key keeps its first value for the whole open. |
| `host.webview.open(page)`, `.close()` | One window with a web page, which gets no way to call Hammerspoon; `false` before macOS 26. |
| `host.urlEvents.bind(name, fn)`, `.unbind(name)` | `hammerspoon2://<name>?…` URLs; `fn` gets the decoded fields. |
| `host.trust.has(name, text)`, `.add(name, text)` | What the person said yes to, for a text as it was then. |
| `host.bluetooth.powered()`, `.list()`, `.connect(address)`, `.disconnect(address)` | The paired devices as `{ name, address, connected, battery, type }`; the last two reject with the reason. |
| `host.displays.list()`, `.modes(id)`, `.setMode(id, mode)`, `.setBrightness(id, share)`, `.setMain(id)` | The displays as `{ id, name, main, mode, brightness }`, a mode as `{ width, height, scale, frequency }`; `brightness` is from 0 to 1, `null` when macOS cannot change it. The last three answer whether it worked. |
| `host.layouts.list()`, `.select(layout)` | The keyboard layouts and input methods as `{ name, method, current }`. |
| `host.sharing.send(service, { paths, url, text })` | Opens the window of `airdrop` or `mail` (a new message) for one of the three; AirDrop gets a text as a file. Rejects with the reason. |
| `host.translation.status(from, to)`, `.translate(text, from, to)` | macOS's own translation; `"installed"`, `"supported"` (not downloaded) or `"unsupported"`. |
| `host.quickActions.add(event)` | Writes the two Quick Actions of the right-click menu, which open `hammerspoon2://<event>`; answers what went wrong, or null. |
| `host.audio.outputs()`, `.inputs()`, `.setOutput(uid)`, `.setInput(uid)`, `.setVolume(share)`, `.inputMuted(uid)`, `.setInputMuted(uid, muted)` | The sound devices as `{ uid, name, current }`, and what can be done to one. |
| `host.spaces.list()`, `.goTo(id)`, `.add(…)`, `.remove(id)`, `.missionControl()`, `.appExpose()`, `.showDesktop()` | The desktops and fullscreen apps of each screen. Going to, adding and removing one opens Mission Control for a moment, and rejects with the reason when macOS did not do it. |
| `host.menubar.show({ symbol, tooltip, entries })`, `.hide()` | One item in the menu bar, with a menu that is made each time it opens. |
| `host.hammerspoon.info()`, `.reload()`, `.openConsole()`, `.onRelaunch(fn)` | Hammerspoon itself: `{ id, name, configDir }`, its reload and its console. |
| `host.sleep()`, `.startScreenSaver()`, `.isDark()`, `.defaultBrowser()`, `.iconUrl(icon)` | The Mac sleeps or shows its screen saver; whether dark mode is on; the bundle id of the default browser; the image of an icon as an address, for a page. |
| `host.after(seconds, fn)` | A timer. |
| `host.restart()` | Reads the files and loads every plugin again. |

### Row

Every row is an item. `label` is required.

| Field | Meaning |
|---|---|
| `label`, `description` | The two lines of the row. |
| `kind`, `id` | What the item is and which one. History is kept under `kind:id`; `key` replaces that. |
| `command`, `args` | What picking the row runs. The row itself is given to the first argument of the command that takes its kind. |
| `picker` | A picker that picking the row opens, with the row as its item. |
| `keywords` | Texts matched beside the label (the first 400 characters in all). The description is never matched. |
| `icon` | `{ app: bundleId }`, `{ file: path }`, `{ fileType: uti }`, `{ symbol: sfSymbolName }`, `{ path: imageFile }` or `{ font: name, glyph: text }`. |
| `alwaysShow` | Kept whatever is typed, after the matching rows. |
| `first` | On a row of a `search` source: above the matching rows, for a row the person asked for by its prefix. |
| `enabled: false` | Shown faded; picking it does nothing. |
| `when` | The row is shown only while the clause holds. |
| `section` | A heading for this row and those after it with the same one. The sections keep the order the source gives them, and the ranker orders the rows inside one. Ordered by what is typed, the rows have none. A picker's `sections` set it too. The chooser draws no headings and names the section on its first row; another presenter can draw them. |
| `value` | In a question: the answer, in place of the row. |
| any other field | Stays on the item: `path`, `url`, `pid`. A `when` clause reads it by name. |

A row whose own pick must leave nothing behind has the command `quickOpen.acceptWithoutHistory` with
`{ row, text: "" }`, where `row` has the command that does the work and no private text. The ranker, the texts typed before and
`picked` are not told. Such a row cannot be a favorite or have a key, and `rerun` leaves out an action on it. `plugins/maccy.js` is the model.

### Command

| Field | Meaning |
|---|---|
| `id`, `title`, `category` | The palette row reads `Category: Title`. A command without a title is not in the palette or among the actions; a picker that names it shows its id. `${query}` in the title is the typed text of a text command. |
| `icon` | An icon descriptor, drawn on the command's row in the palette, in the actions and as a text command. |
| `first` | `true`: among the actions of a row it comes before those without it. For what a person wrote themself. |
| `keywords` | Other words that find it, such as `["speech", "voice"]` for Start Dictation. The id always does, and so do the words in `core/synonyms.js`. |
| `toggled` | A `when` clause that holds while what the command switches is on, as VS Code's `toggled`. The row then reads On or Off beside its key. A context key that answers with a promise fills in later, and the list does not wait. After the command ran, the keys are read anew. |
| `requires` | Experimental. A list of conditions that are made true before `run`, such as `["tailscaleOn"]`. See [What a command requires](#what-a-command-requires). |
| `palette: false` | Not in the palette (it is still offered on `cmd+k` and runs by id). |
| `when` | The command is offered only while the clause holds. A key or a call by id still runs it, so `run` checks what it needs. |
| `args` | `{ name: argument }`, asked in this order. |
| `confirm` | A text with `${arg.field}`, or `(values, ctx) => text or null`, which may be a promise. Asked last, Yes or No. |
| `after` | `"close"` (default: the launcher closes before `run`), `"stay"` (it stays, on the row that was picked) or `"back"` (one level up). With `"stay"` and `"back"` the launcher does not wait for a slow `run`: it takes the next key, and the command calls `cl.invalidate` when its rows changed. `cl.executeCommand` always waits. |
| `released` | Called without arguments when the key that ran the command is let go, for one that lasts while a key is held, such as Speak a Command. Only for an entry with `global`. |
| `prefix` | A text command's own prefix: typing it shows the command alone with the rest as its text. |
| `run(values, ctx)` | May return a promise. An exception is one alert. What it returns is below. |

What `run` returns, also as a promise, is one of these:

| Returned | What becomes of it |
|---|---|
| nothing | The command did its work. |
| `{ code, stdout, stderr }` | As `cl.exec` gives it. A `code` other than 0 is a failure: `runCommands` stops there, and a requirement is not met. |
| an item: an object with a `kind` | In `runCommands` the next command gets it, as if it had been picked: its first argument that takes the item and that the step does not name. |
| another value | Only for who called: `cl.executeCommand` resolves with what was returned, whichever of these it is. |

An item of a kind that the next command does not take is left aside. One of the right kind that its `when` refuses stops
the sequence, as nothing else is taken in its place. Only the next command gets it. A command that gives an item returns
a `code` when it fails, such as `{ code: 1 }`: after a return of nothing the next command would take what is in front.

A text command is a command with an argument that has `text: true`. The palette offers it
with what is typed as its text; a picker with `textCommands: "fallback"` (the root) offers
every text command when nothing else matches; with a `prefix`, typing the prefix shows the
command alone. `plugins/brew.js` is the model.

### Argument

| Field | Meaning |
|---|---|
| `kind` | The item kind it takes, or a list of kinds. It decides what is offered and asked; a value given by id (a key's `args`, a call) is not checked against it, so `run` checks what it needs. |
| `when` | A clause over the item: `viewItem` is its kind, its fields are keys, item context keys are computed for it. |
| `pick` | Where the question's rows come from: a source name, a picker name, or a list. Without it, an item argument asks every source whose `kinds` it takes. |
| `options` | Choices: values, rows, or `(values, ctx) => rows` or a promise of them. `values` holds the answers given before. Use `pick` when a source already has the rows. Rows with the same label and no `key` or `id` are one row, so give rows that can share a name a `key`. |
| `text: true` | Takes typed text. `validate(text, values)` returns a reason to refuse it. |
| `current`, `preferCurrent` | `current` names a context key holding an item or a value. It answers when the command runs by id (a key, a call); with `preferCurrent` also when picked from a list. It marks no row: to mark the option in use, give that row a `description`. |
| `optional` | Not asked when nothing gives it. |
| `canPickMany` | Takes several items or answers, as in VS Code's quick pick. `run`, `confirm` and the questions after it always get a list, also for one; an `optional` one that is left out stays `undefined`. Without it, the command is not offered for several. An item with `paths`, such as a selection in Finder, is one item of the list: `lib/paths.js` gives all paths. |
| `title`, `placeholder`, `empty` | The question's prompt, and the text when it has no rows. |

### Source

| Field | Meaning |
|---|---|
| `mode` | `"list"`: asked once for each level with `""`, filtered by the kernel. `"search"`: asked on each keystroke with the text; its rows are shown as given, after the list rows. `"actions"`: asked for the actions of `given.item`, only of the `kinds` it names if it names any; it returns an array, joins no list, and a row may have a `when`. |
| `rows(query, ctx, signal, given)` | `given` is what is known where the rows are asked for: in a question, the answers before it by name (`given.repository`); in a picker a row opened, that row as `given.item`; else `{}`. Returns rows or a promise of rows. Return an array at once when you can: a promise shows `Searching…` first. `signal.aborted` and `signal.addEventListener("abort", fn)` say the call was cancelled. |
| `kinds` | The item kinds its rows carry, so a question for that kind asks this source. |
| `pickers` | The pickers it joins, by name. |
| `inFirstList` | `true`: it joins the list that the plugins set as `quickOpen.defaultPicker`, whatever its name. |
| `uses` | Context keys it reads, when it reads them after an `await`. Keys read before are tracked. |
| `delay` | For `"search"`: the seconds without a keystroke before it is asked. Without it, each keystroke asks and the call before is cancelled through `signal`. |

### Picker

The fields a person can set are declared once, in `core/pickers.js`: the schema of `settings.json`, the checks and the settings window come from it.

| Field | Meaning |
|---|---|
| `name`, `title`, `placeholder`, `empty` | Its name, and what the field shows. |
| `description` | One sentence on what it shows, for the settings window. |
| `prefix` | Typing it in the entry picker switches to this picker; a word carries its space (`"recent "`). Shipped plugins declare none but `>`, `?`, `recent ` and `context `: a word takes searches away from the entry picker, so it is the person's choice. |
| `replaces` | `true` when it takes the place of another plugin's picker with the same name on purpose. |
| `keywords` | Other words that find the picker in the entry picker and in the help. |
| `palette: false` | Only a command opens it: it is in neither the entry picker nor the help. |
| `sources` | Source names, beside the sources that name the picker. The kernel's own source `commands` is the palette. |
| `commands` | A view: the commands it shows, in this order. Each is an id, or `{ command, args, title, icon, mnemonic, after, repeat, when }`, where all but `command` change how it is shown or run here. A command keeps its own name and icon, and its own `when` must hold too. `{ picker, title, icon, mnemonic, when }` leads to another picker; back from there comes to this one. In a list of the person's own a name that does not exist is a problem; in a shipped one the entry is left out, as its plugin may be off. |
| `presenter` | The presenter that draws it, `"keyPanel"` for the host's key panel. Without one the launcher's own. Typing the picker's prefix goes on in the list. |
| `without` | What the list leaves out, by name: a source, also one that names this list itself, a command, or a picker its rows lead to. The command keeps its keys and stays in other lists. |
| `sections` | `[{ source, limit, title, when }]`: with nothing typed, the first rows of each source, then the rest. A section whose `when` does not hold is left out, and its rows are among the rest. |
| `textCommands: "fallback"` | When nothing matches, offer the commands that take text. |
| `order: "given"` | With nothing typed the rows keep the order the sources give, and use does not move them. Typed text filters and orders by match. Without it rows are ordered by match and by use. A question that takes its rows from a picker (`pick`) does not take its `order`. |

`plugins/workbench.js` ships `root` (the default), `commands` (`>`), `recent` (`recent `) and `home`
(a list whose rows lead to other pickers, opened by `workbench.showHome`). A source of things the person used names `recent` in its `pickers`.

A level that is shown again (after a command that stays, after its actions, after a picker
it opened) takes up the row it was left on, and asks a source again when the source was
invalidated or a context key it read resolved meanwhile.

A picked row runs its `command` or opens its `picker`. A row with neither opens its actions,
when a command takes its kind; otherwise the pick does nothing.

Rows that were selected with `quickOpen.toggleSelection` belong to the level and go with it. They stay while the text changes, and
they stand in the place of the highlighted row for `quickOpen.showActions`, for a key and for a pick, which then opens the
actions. An action has to take each of them, by its `when` too. A source with the mode `actions` is for one item and is not asked.
A row can be selected when a command takes several of it, or when the question does. In a command with `current`, several items that
it cannot take are refused as one is.

The picker's own controls are commands, for keybindings and for rows: `quickOpen` (with `{ picker, query }`),
`quickOpen.back`, `quickOpen.hide`, `quickOpen.showActions`, `quickOpen.sendText`, `quickOpen.toggleSelection`, `quickOpen.selectNext`,
`quickOpen.selectPrevious`, `quickOpen.accept`, `quickOpen.acceptInBackground` (picks the row, and the launcher stays), `quickOpen.acceptWithoutHistory` (picks it, and neither the ranker nor `picked` is told), `quickOpen.showRows`, `quickOpen.showPreviousInput` and
`quickOpen.clearInputHistory`, `quickOpen.resetRanking`. An arrow key bound to one of them is taken from the list only while its `when`
applies: the kernel names those keys to `host.onListKeys`. While the launcher is open, an entry
without `global` wins over a `global` entry of the same key. Those that act on the open list work only as a key or from a row: as a step of
`runCommands` they say so, and the steps after them do not run.

### Presenter

| Member | Meaning |
|---|---|
| `show(view)` | Opens the picker, or draws a new level in the open one. |
| `update(view)` | Draws the open level again: other rows, another highlight. |
| `hide()` | Closes the picker and reports nothing. |
| `highlighted()` | The index of the highlighted row. |
| `onQuery(text)`, `onPick(index, modifiers)`, `onDismiss("escape" or "away")` | Set by the kernel while this presenter is active, `null` otherwise. The presenter calls them. |
| `onHighlight(index)` | Set by the kernel as well; called with the highlighted row, for a presenter with `preview`. |
| `preview(content)` | Optional: shows this beside the rows, without taking the focus; `null` takes it away. `hide()` does too. |
| `escape()` | Optional: closes as escape does, for a host whose escape key is a hotkey. |
| `displayName`, `keysOnly` | Optional: its name for a person, and whether it draws keys only, so it cannot be the launcher's own. |
| `listsOnly` | Optional: it draws only the lists that name it. Their questions go to the launcher's own presenter, and it is no choice for `quickOpen.presenter`. |
| `drawsKeys` | Optional: `true` when it draws the key of a row itself, from `keybinding`. |
| `picture(style, appearance, theme)` | Optional: how it looks with this style and theme in `"light"` or `"dark"`, as the address of an image. It opens nothing. The settings window shows it on Appearance and on the page of its plugin. |
| `isAvailable()` | Optional: whether it can draw now, asked before each list. While it says no, the launcher's own presenter draws. |
| `style()` | Optional: its own settings, put over `quickOpen.style` in the view. |

`view` is `{ placeholder, query, selected, rows, theme }`. `selectQuery` says that the text is from last time: select it, so that typing replaces it. `screen` is the setting `quickOpen.screen`, when it is not the default. `theme` is that of `cl.theme()`. A row has `label`, `description`, `icon`
and `enabled`, and, when the row has them, `kind`, `id`, `section` (its heading, drawn where
it changes) and `positions` (the places in `label` of the letters the query matched). `picked` is true for a selected row, which has a ✓ in
its description too. The chooser ignores `kind`, `id`, `picked` and `positions`. `keybinding` is the signs of its key, such as `["⇧", "⌘", "P"]`, for a presenter
with `drawsKeys`; for another one the key is in the description. `mnemonic` (the letter that picks the row) and `repeat` (a held
key picks it again) are for a presenter with keys. `next` says what a pick does when it does not
close the launcher: `"level"` leads to more rows, `"stay"` keeps these. A view with `delay` is
drawn after so many seconds, but takes its keys at once. `style` is the setting `quickOpen.style` without
its mistakes, when it says something: colours as `#RRGGBB` or `#RRGGBBAA` and sizes in points
(`core/style.js`). A presenter draws what it can of it; the key panel takes no text sizes.
`over` is there for the actions of a row: the view they belong to, with that row in `selected`. A presenter that can
leaves it on the screen and draws the actions small above it; any other ignores it and draws a level like the rest.
It is still a level of its own: escape goes back to the list through `show`.

The hierarchy is in the pickers, not in the presenter: a pick can lead to more rows, and back
goes up. A list and a panel are two ways to show the same levels, so no presenter keeps a
hierarchy of its own.

A picker can name its presenter. It draws the picker also when its prefix is typed, unless it is for keys only: then the list goes on. Actions, a question with a few fixed answers and Yes or No are
then drawn by it too; a question that searches or takes text goes to the list. The host brings
one for a searchable list, `richChooser`, drawn by the Spoon RichChooser (`host/richchooser.js`), one, `grid`, for the same with the rows as tiles in columns (the layout `grid` of that Spoon; its actions lie over it as a list), and one, `keyPanel`: tiles with an icon, a name, a state and a key. The Spoon KeyPanel draws them when
the person has loaded it; `host/keypanel.js` puts the view into its words. A row
without a `mnemonic` gets a free letter. It has the theme of the list. Backspace in a panel goes up a level, as escape does. Rows that cannot be picked are lines above the tiles.
While it is shown it takes every letter and digit, so a key without a tile does nothing.

Who owns which key: the presenter owns the keys inside its own window (typing, arrows,
return with or without modifiers, escape) and reports them. The chords of `keybindings.json`
reach the kernel through the host's hotkeys, whichever presenter is active. A presenter
filters nothing, orders nothing and adds no rows. `tests/kernel.test.js` ("presenters") has
the smallest one.

### Context

A getter is `(ctx) => value` or a promise of one, computed at most once per open and only
when read. With `when`, it is computed only while the clause holds. With `item: true` the
getter is `(ctx, item) => value`, computed per item for a clause about a row. Keys the kernel
sets: `viewItem`, `activePicker`, `hasQuery`, `hasPreviousInput`, `isCompact`, `config.<plugin>.<key>`. Keys of `plugins/apps.js`:
`frontmostApp` (an app item), `frontmostAppID`, `frontmostAppName`, and the item key `appRunning`.

### What the shipped plugins give to others

| Plugin | Item kinds | Context keys | Commands run by id |
|---|---|---|---|
| `apps` | `app` | `frontmostApp`, `frontmostAppID`, `frontmostAppName`, item key `appRunning` | `apps.open`, `apps.toggle`, `apps.quit`, `apps.restart`, `apps.forceQuit`, `apps.hideOthers`, `apps.quitAllButThis` with `{ app }`, `apps.quitAll` |
| `files` | `file`, `folder` (with `path`; `paths` when several), `template` | `finderSelection`, `finderFolder` (Finder's front window), `openDocument` (the file in the window in front, not in Finder), `currentFile` (the first of `finderSelection` and `openDocument`, for a command that leaves the file as it is) | `files.open`, `files.quickLook`, `files.rename` with `{ target, name }`, `files.compress`, `files.newFolder` and `files.newFile` with `{ folder, name }`, `files.newFileFromTemplate` with `{ template, folder, name }` (an item or the name of a file in the folder of templates), `files.openTemplates`, `files.showNewest` with `{ folder }` (opens the list `files.newest`), `files.revealInFinder`, `files.copy`, `files.copyPath`, `files.moveTo` with `{ target, folder }`, `files.openLatestDownload` |
| `new` | | | The list **New**. A command joins it by a title that starts with "New", or by the keyword `new`; rows join by naming the picker |
| `collection` | | item key `inCollection` | `collection.add` and `collection.remove` with `{ target }` (an item or a path), `collection.show`, `collection.clear`; the first row of its list is a `file` or `folder` item with every path in `paths`, as `finderSelection` has for several |
| `filedialog` | | `hasFileDialog` | `filedialog.goTo` with `{ folder }` (an item or a path); off as shipped and not proved on screen |
| `pdf` | | item key `isPdf`, `qpdfInstalled`, `pdftotextInstalled` | `pdf.splitPages`, `pdf.extractText`, `pdf.makeSmaller` with `{ pdf }` (an item or a path) |
| `projects` | `project`, `remoteProject` | | `projects.open` |
| `git` | `branch`, `stash` | item key `gitRepository` | sources `git.repositories` (`owner/name`), `git.branches`, `git.stashes` for a question after `repository` |
| `github` | `url` | item key `githubRepository` | `github.openIssue`, `github.openPullRequest` with `{ repository }`, `github.cloneRepository` with a `url` or `tab` item; sources `github.myRepositories`, `github.myPullRequests`, `github.myIssues` |
| `zoxide` | `folder` | | `zoxide.open` with `{ folder }` (an item or a path), which counts the visit; both this and `projects` read through `lib/zoxide.js` |
| `windows` | `window`, `windowArrangement` | `focusedWindow` | `windows.move` with `{ layout }`; `windows.restore`; `windows.saveArrangement` with `{ name }`, `windows.restoreArrangement` and `windows.deleteArrangement` with `{ arrangement }` (an item or its name), kept in `arrangements.json` of the person's folder; `windows.showControls`: the view `windows.controls`; the setting `windows.provider` sends the moves to Rectangle, yabai, AeroSpace or Raycast |
| `spaces` | `desktop`, `fullscreenSpace` | | `spaces.goTo` with `{ space }` (an item or a desktop's number), `spaces.next`, `spaces.previous`, `spaces.add`, `spaces.remove`, `spaces.missionControl`, `spaces.appExpose`, `spaces.showDesktop` |
| `appmenus` | `menu` | | `appmenus.select` with `{ app, path }`, `appmenus.openRecent` with `{ app }` (an item or a bundle id) |
| `browser` | `tab`, `url` (with `url`) | `activeTab`, `url`, `pageTitle` | `browser.open` with `{ page, application, revealIfOpen }` (a bundle id in place of the browser; go to the tab that shows the page), `browser.searchWeb`; the **History** picker is not in the entry picker, and its rows save no URL |
| `calendar` | `event` (with `start`, `meeting`), `reminder` (with `due`) | item key `hasMeeting` | `calendar.join`, `calendar.show` with `{ event }`, `calendar.joinNext`, `calendar.newEvent`, `calendar.copyFreeTimes` with `{ days }` (optional), `calendar.addEvent` with `{ title, start, end, allDay }` (milliseconds; the end of a whole day is the start of the next one), which opens an iCalendar file in the calendar app, `calendar.addReminder` with `{ text }`, `calendar.completeReminder` with `{ reminder }`, `calendar.allowAccess`; `host.calendar` and `host.permissions`; the source `calendar.next`, at most one event, is the first section of `root` and is drawn with what was read last |
| `keepawake` | | `keepAwake` | `keepawake.for` with `{ value }` |
| `editor` | | | `editor.open` with `{ target, line, remote }` |
| `terminal` | | | `terminal.open` with `{ target }`, `terminal.run` with `{ cmd, target, keepOpen, title }`; without `target` the home folder; a `cmd` list whose program the login shell does not find gives an alert and no window |
| `system` | `disk` (with `path`) | `isDark`, `showsHiddenFiles`, `stageManager` | `system.eject` with `{ disk }`, the source `system.disks`; `system.open` and `system.reveal` with `{ target, bundle, application, title }` (a path or URL; an alert when it fails, so prefer them to `cl.host.open`), `system.openWith` with `{ target, app: { path, name } }`, `system.copy` with `{ text, isPrivate }`, where `isPrivate` keeps it out of clipboard histories, `system.paste` with `{ text }`, for files `{ paths }`, or `{ copied: true }` for what is on the clipboard already, `system.sleepDisplays`, `system.toggleHiddenFiles`, `system.toggleStageManager`, `system.dismissNotifications` |
| `snippets` | `snippet` | `hasSnippets`, `hasFileSnippets` | `lib/snippets.js` reads VS Code's files and syntax; nothing in it reads the screen. `snippets.insert` and `snippets.copy` with `{ snippet }` (an item or its name), `snippets.insertForFile` and `snippets.copyForFile` with `{ file, snippet }`, `snippets.expandPrefix`, `snippets.configure`. Own files are in `snippets/` of the person's folder; `snippets.includeVSCode` reads VS Code's folder too, whose mistakes make a row grey and are no problem. A file is read again when it was written. A second snippet with one name is `name (file)`. The texts of the Spoon Snippets are rows as well, pasted as they are. Expand Prefix selects with keys and reads the selection through Accessibility, never through the clipboard |
| `screenshots` | `file` | | `screenshots.pasteLatest`, `screenshots.showToolbar`, `screenshots.captureScreen`, `screenshots.captureSelection`, `screenshots.copyScreen`, `screenshots.copySelection` |
| `systemsettings` | `systemSettingsPane` (with `url`) | | `systemsettings.openPane`, `systemsettings.copyUrl` with `{ pane }` |
| `media` | | | `media.playPause`, `media.nextTrack`, `media.previousTrack`, `media.volumeUp`, `media.volumeDown`, `media.mute` (through `host.systemKeyStroke(key)`), `media.showControls`: the view `media.controls` in the key panel |
| `hammerspoon` | | | `hammerspoon.reload`, `hammerspoon.openConsole`, `hammerspoon.openSettings` (its own menu item, as there is no call), `hammerspoon.openConfigFolder` |
| `maccy` | `maccyCopy`; its `text`, `url`, `file` and `folder` rows have the copy's number in `maccyCopy` | `maccyInstalled` | `maccy.open`; the **Clipboard** picker, read from Maccy's database. Its sources are searches, so `cl.getRows` and questions do not reach them, and its rows leave nothing behind (see Row) |
| `raycast` | `raycastCommand` | `raycastInstalled` | `raycast.open` with `{ target, title, fallbackText }`; rows from `raycast.commands` and `raycast.scriptDirectories` |
| `ssh` | `sshHost` (with `host`) | | `ssh.connect` (also takes a `remoteProject`), `ssh.connectInEditor` |
| `grep` | `textMatch` (with `path`, `line`) | | `grep.searchIn` with `{ place, match }`; folders from `grep.roots` |
| `selection` | `text` (with `text`) | `selectedText` (up to 1,000 characters), `wholeSelectedText` (up to 50,000), `selectionTooLong` (more than that) | `selection.lookUp`, `selection.searchWeb`, `selection.copy` with `{ item }`; `selection.appendToClipboard`, which takes only the selection (`id == 'selectedText'`) |
| `vscode` | | `vscodeInstalled` | ten commands while VS Code is in front and four from any app, such as `vscode.goToFile`, `vscode.open` with `{ target }`, `vscode.openAtLine` with `{ target, line }` |
| `urlhandler` | | `canHaveLink` | a `hammerspoon2://commandlayer?command=<id>&args=<JSON object>` URL runs a command listed in `urlhandler.commands`; `urlhandler.copyLink` with `{ row }` copies the URL of a command's row, and asks before it adds the command to that list; off as shipped |
| `context` | | | the `context ` picker (`cmd+.`): the items of `finderSelection`, `activeTab`, `selectedText`, `openDocument` and `focusedWindow`; a pick opens the actions |
| `ambient` | | `clipboard` (unset for a private copy), `hostName`, `online` | |
| `secureinput` | | `secureInput`, `secureInputApp` | while Secure Input is on, `system` warns in place of a key press that macOS would drop; `media` presses its key and warns |
| `sites` | | | a command per entry of `sites/*.jsonc`, `sites.<site>.<title>`, offered while `url` matches; it presses the site's keys or runs its JavaScript |
| `tasks` | `task` | `hasProjectTasks` | `lib/tasks.js` reads a `tasks.json`, quotes as VS Code and orders what runs; nothing in it runs. Each own task is a command `tasks.<name>`: its variables are its arguments (`file`, `folder`, `text`, `link`), so the kernel offers it on the rows that fit. `tasks.runTask` with `{ task }` (an item or its label), `tasks.runProjectTask` with `{ project, task }`, `tasks.runProjectTaskOnFile` with `{ file, task }`, `tasks.runBuildTask` and `tasks.runTestTask` with `{ project }`, `tasks.openUserTasks`, `tasks.addToRightClickMenu`. What runs in a terminal goes through `terminal.run`. Consecutive terminal tasks are one script; when something follows, it writes its exit code into a temporary file that is looked at every half second. A value from an item or the screen is always a text for the shell; the answer to an input goes in as it was typed, as in VS Code |
| `rerun` | | | `rerun.last`, `rerun.recent`; the latest 20 picks with their arguments, in memory only |
| `developer` | | | `developer.showLogs` (through `hammerspoon.openConsole`), `developer.setLogLevel` with `{ level }`, `developer.inspectContextKeys` with `{ key }`, `developer.showPerformance` with `{ name }`, `developer.resetPerformance` |
| `vscodebridge` | | `vscodeBridge` | `vscodebridge.run` with `{ command, args }` (any VS Code command by id), `vscodebridge.findInFiles` and `vscodebridge.quickOpen` with `{ query }`, `vscodebridge.runTask`, `vscodebridge.runCommand`; off as shipped, needs the Command Layer extension in VS Code |
| `menubar` | | | the item in the menu bar; the setting `menubar.commands` names its commands |
| `settingswindow` | | `canHaveKeybinding`, `canConfigureCommand`, `canConfigurePlugin` | `settingswindow.open`, `settingswindow.setKeybinding`, `settingswindow.configureCommand` and `settingswindow.configurePlugin` with `{ row }`, `settingswindow.set` with `{ key, value }` for a plugin with a switch of its own, which gives `true` once it is written; it alone writes the person's files, through `lib/jsoncedit.js` |
| `welcome` | | | `welcome.open`: the start page. It lists what the plugins declare (`requires`, off as shipped) and `host.permissions` |
| `form` | | | `form.open` with `{ title, fields: [{ name, placeholder, options, value, optional }] }` gives the answers by name, or nothing when it was left; `value` stands in the field at first and an `optional` field may stay empty; `lib/fill.js` uses it for more than one question, and for one with either of these |
| `aliases` | | | the setting `aliases.commands`, `[{ alias, command, args }]` |
| `favorites` | | `isFavorite`, `canBeFavorite` | `favorites.add`, `favorites.remove`, `favorites.moveUp` and `favorites.moveDown` with `{ row }`, through `settingswindow.set`. A write loads the settings again and closes the launcher, so a move is written once the launcher has closed, or when the plugin is unloaded; what a row runs is worked out in `lib/whatruns.js`. A row can be a favorite, and have a keybinding, when it has a `path` or names its item in `args`, as `args: { pane: { kind, id, url, label } }`; a row that is gone tomorrow, such as a window, does neither |
| `notes` | `note` | | `notes.open` with `{ note }` (an item or its id), `notes.newNote` with `{ query }`, `notes.newNoteFromText` with `{ item }`; titles only, through JavaScript for Automation |
| `webview` | | | `webview.open` with `{ target, html, file, title, width, height }`: one window, closed with escape |
| `wezterm` | `weztermPane` | | `wezterm.focusPane` with `{ pane }` (an item or its number), `wezterm.focusTerminal` with `{ terminals }` (device paths such as `/dev/ttys003`), which answers whether a pane has one; no rows and no process while WezTerm is not running |
| `workbench` | | | the lists `root`, `commands`, `recent` and `home`, and `workbench.showHome`, `workbench.openSettings`, `workbench.openKeybindings`, `workbench.reload`, `workbench.showProblems`, `workbench.clearSearchHistory` |
| `ranking` | | | the ranker, and `ranking.reset` for one row and `ranking.resetAll` |
| `states` | | | a panel over `cl.getStates()` |
| `chooser`, `richchooser`, `keypanel` | | | the presenters `chooser`; `richChooser` and `grid`; `keyPanel`. Each of the last two plugins needs its Spoon |
| `emoji` | `emoji` | | `emoji.insert` and `emoji.copy` with `{ emoji }`; the list **Emoji**, drawn by `grid` |
| `dates` | `number` | | the answer as a row while you type |
| `textcapture` | | | `textcapture.capture` |
| `zellij` | `zellijSession` (with `exited`) | | `zellij.openSession`, `zellij.killSession`, `zellij.deleteSession` with `{ session }` (an item or its name), `zellij.newSession` with `{ query }` |
| `yabai` | `yabaiSpace` | | `yabai.focusSpace` with `{ space }` (an item, a number or a label); no rows without its socket |
| `help` | `picker` | | the `?` picker; its rows run `quickOpen` with `{ query }`; the entry picker shows the pickers among them once something is typed |
| `codicons` | `icon` | | the icon theme `codicons`, the **Icons** picker, `codicons.copyName`, `codicons.showTable` (writes one HTML page of every icon through `host.pages.write(name, text)` and opens it) |
| `lazygit` | | | `lazygit.open` with `{ folder }` (an item with `path`) |
| `brew` | | | `brew.install`, `brew.search`, `brew.info` with `{ query }` |
| `audio` | | | `audio.setOutputDevice`, `audio.setInputDevice` with `{ device }` (a UID), `audio.setVolume` with `{ percent }` (0 to 100), `audio.toggleMicrophoneMute` with `{ muted }` |
| `calculator` | `number` | | `calculator.copy` with `{ number }` |
| `colors` | `color` | | `colors.copy` with `{ color }` (an item or a text); the source `colors.answer` in the root, and the **Colours** picker, which reads the context key `clipboard` while nothing is typed. The icon of a row is an SVG written with `host.pages.write` |
| `processes` | `process` (with `pid`, and `port` in the list of ports) | | `processes.quit`, `processes.forceQuit` with `{ process }` |
| `quicklinks` | `quicklink` (with `url`) | `hasTextQuicklinks` | `quicklinks.open` with `{ url, query, application, revealIfOpen }`, `quicklinks.openWithText` with `{ link, query }`, `quicklinks.copyUrl` |
| `shortcuts` | `shortcut` | | `shortcuts.run` with `{ shortcut }` (a name or a row), `shortcuts.startFocus` with `{ focus, length }` (a shortcut named `Focus …`, which gets the end as text on its input, such as `2027-01-31 09:05`), the source `shortcuts.focuses` |
| `shell` | `shellCommand`, `shellList`, `shellLine` (with `text`) | | `shell.pickFromList` with `{ list, line }`, a list of `shell.lists` by its title; `shell.run` with `{ cmd, title, cwd, output, values }`: a list runs as it is, a text through `zsh -lc`; `output: "window"` shows all of it |
| `uv` | `uvTool`, `uvPython`, `pythonPackage` | | `uv.upgradeTool`, `uv.uninstallTool` with `{ tool }`, `uv.upgradeAllTools`, `uv.installTool`, `uv.uninstallPython`, `uv.showPackages` with `{ place }` (a project, a folder or a Python) |
| `tldr` | `tldrPage` | | `tldr.copyExample`, `tldr.pasteExample` with `{ page, example }`, `tldr.update` |
| `duckdb` | | `isDataFile` of a row | `duckdb.describe` with `{ file }` |
| `units` | `number` | | the source `units.answer` in the root; `units.updateRates` |
| `claude` | `claudeSession` (with `path`, `app`) | `claudeDesktop` | `claude.goToSession` with `{ session }`, `claude.newSession` with `{ place }`, `claude.ask` with `{ query }` |
| `ai` | | | `ai.ask` with `{ query, service }`, `ai.askAboutText` with `{ item, prompt, service }`. It runs `<service>.ask` with `{ query }`, so a plugin with such a command is a service; `service` is that of `ai.service` when it is left out |
| `chatgpt` | | | `chatgpt.ask` with `{ query }`; both this and `claude` have it from `lib/ask.js` |
| `todoist` | `todoistTask` | | `todoist.open`, `todoist.complete` with `{ task }`, `todoist.addTask` with `{ query }`; the source `todoist.tasks`; off as shipped. `lib/account.js` sends its requests: `curl` gets the token in its input, and a failure is a text for the person |
| `notion` | `notionPage` (with `url`) | | `notion.open` with `{ page }`; the source `notion.pages`, a search; off as shipped. Read only, through `lib/account.js` |
| `linear` | `linearIssue` (with `identifier`, `url`, `branchName`) | | `linear.open`, `linear.copyId`, `linear.copyLink`, `linear.copyBranchName` with `{ issue }`, `linear.newIssue` with `{ query }`; the source `linear.issues`, a search; off as shipped. Read only |
| `slack` | `slackChat` (with `type`, `team`), `slackMessage` (with `url`) | | `slack.open` with `{ chat }`, `slack.openMessage` and `slack.copyLink` with `{ message }`; the sources `slack.chats` and `slack.messages`; off as shipped. Read only |
| `ytdlp` | | `ytdlpInstalled` | `ytdlp.downloadVideo` and `ytdlp.downloadAudio` with `{ page }`, in the terminal |
| `docker` | `container` (with `state`, `addresses`) | | `docker.start`, `docker.stop`, `docker.restart`, `docker.remove`, `docker.showLogs`, `docker.openShell`, `docker.openInBrowser`, `docker.copyId` with `{ container }`; on a row only, not in the palette |
| `obsidian` | `file` (a note, with `path`) | item key `obsidianNote` | `obsidian.open` with `{ note }`, `obsidian.newNote` and `obsidian.appendToDailyNote` with `{ query }`, `obsidian.openDailyNote` |
| `zotero` | `zoteroItem` (with `itemType`, `citationKey`, `doi`, `link`, `pdf`) | | `zotero.showItem`, `zotero.openPdf`, `zotero.copyCitationKey`, `zotero.copyReference`, `zotero.copyDoi`, `zotero.copyLink` with `{ item }`; on a row only. `zotero.showPaper` with `{ paper }` shows a paper of `lib/papers.js`. The sources `zotero.typedPaper` (in the root) and `zotero.paper` (in the picker `papers`) give the item of a DOI or an arXiv number |
| `papers` | `paper` (with `doi`, `label`, `url`, and `arxiv`, `pdf` for one of arXiv) | `currentPaper`; item keys `isPaper`, `isArxivPaper` | `papers.openPage`, `papers.openPdf`, `papers.copyBibtex`, `papers.copyReference`, `papers.findInZotero` with `{ item }` (a `paper`, `text`, `url` or `tab`, or a text); the sources `papers.typed` in the root and `papers.list` in the **Papers** picker. `lib/papers.js` reads the identifiers: `readPaper` is strict, for the root, and `papersIn` finds them in any text |
| `perplexity`, `gemini` | | | `perplexity.ask` and `gemini.ask`, as `chatgpt`; `askInBrowser` in `lib/ask.js` opens the page |
| `text` | | `jqInstalled`, `pandocInstalled` | `text.formatJson`, `text.minifyJson` with `{ item }`, `text.changeCase`, `text.encode`, `text.copyHash` with `{ item, form }`, `text.pastePlain`, `text.pasteMarkdown`, `text.pasteUuid`, `text.count` with `{ item }`, `text.generatePassword` |
| `myip` | | | `myip.copyLocal`, `myip.copyPublic`, which asks `myip.service` |
| `rewrite` | `rewritePrompt` | `rewriteModel` | `rewrite.text` with `{ item, prompt }`, an entry of `rewrite.prompts` by its title; pastes over the selection if it is still the same, else copies |
| `largetype` | | | `largetype.show` with `{ item }`, `largetype.showTyped` with `{ query }` |
| `sips` | | `isPicture` of a row | `sips.resize` with `{ picture, size }`, `sips.convert` with `{ picture, format }`, `sips.rotate` with `{ picture, degrees }` |
| `video` | | `isVideo` of a row, `ffmpegInstalled` | `video.makeGif` with `{ video, size }` (pixels), `video.makeSmaller` with `{ video, size }` (`Same Size`, `1080p`, `720p` or `480p`) |
| `qrcode` | | | `qrcode.show` with `{ item }` |
| `say` | | `speaking` | `say.text` with `{ item }`, `say.stop` |
| `fortune` | | | `fortune.show` |
| `bluetooth` | `bluetoothDevice` (with `connected`) | | `bluetooth.toggle`, `bluetooth.connect`, `bluetooth.disconnect` with `{ device }` (an item or its address) |
| `displays` | | `onlyDisplay` | `displays.resolution`, `displays.brightness.increase`, `displays.brightness.decrease`, `displays.makeMain` with `{ entry }` (a display's id) |
| `layouts` | | | `layouts.select` with `{ layout }` (its name), `layouts.next` |
| `share` | | | `share.airdrop`, `share.email` with `{ item }`, the email also with `{ to, subject }` (a file, link or text; without one `finderSelection`, `wholeSelectedText`, then `activeTab`) |
| `voice` | | | `voice.search`, `voice.dictate`; the matchers `voice.matchName`, `voice.matchList`, `voice.matchPrefix` with `{ text, guesses }` |
| `fm` | | | `fm.run` with `{ text }`, a sentence in any words; the matcher `fm.match` with `{ text }` |
| `tailscale` | | `tailscaleOn` | `tailscale.up`, `tailscale.down` |
| `vpn` | `vpnConnection` (with `connected`, `application`) | | `vpn.toggle`, `vpn.connect`, `vpn.disconnect` with `{ connection }` (an item or its id in `scutil --nc list`), `vpn.openApp` with an item |
| `imdb` | | | `imdb.search` with `{ query }` |
| `translate` | | | `translate.text` with `{ item }`, `translate.into` with `{ item, language }`; the source `translate.answer` in the root, a `text` with the id `translation`. It waits for a pause in the typing itself, as a `delay` would hold up every other text |
| `applescript` | `appleScript` | | `applescript.run` with `{ script, title }`; resolves with what the script returned |
| `findspoons` | `communitySpoon` (with `url`, and `line` where the folder has the Spoon's name) | | `findspoons.openPage`, `findspoons.copyLine` with `{ spoon }` (an item); the source `findspoons.list`, read from `data/catalog.json` of awesome-hs2 when its picker opens. It installs nothing |
| `spoons` | `spoonAction`, `spoonMethod`, `spoonTextMethod`, `spoonList` | | `spoons.run` with `{ spoon, action }`, `spoons.call` with `{ spoon, method, args, fallback }`; `spoons.callWithText` and `spoons.pickFrom` take a row of `spoons.methods` |

Commands as data: the settings `shell.commands` and `applescript.scripts` hold a person's own
commands, and a keybinding can name `shell.run` or `applescript.run` with its `args`. `${key}`
in them is a context key, filled by `lib/fill.js`: one quoted word in a shell text, a string
with its quotes in a script. An item stands for its `text`, `url` or `path`. `${date}`,
`${date+7d:DD.MM.YYYY}` and the modifiers `${key:/trim:/upcase}` are filled there too; a modifier
runs before the value is quoted or encoded. In a shell text a hole inside quotes, backticks, a
comment, a sum or a here-document is refused (`misplacedHole`), as the quoted word would end there
and the value could run. `fillWhole` is for a text that is of no use half filled: it says which key has no value. `${input:Question}` and `${pick:one,two}` ask in the launcher, once
each; a question that is left runs nothing. A plugin asks in the middle of its work the same way:
`cl.executeCommand("quickOpen.input", { placeholder, options })` resolves with the answer, or
with undefined. Asked while a list stays open (`after: "stay"`, `shift+return`), it stands over the
list, and the list comes back. `runCommands` with `{ commands: [id or { command, args }] }` runs several, one
after the other, and stops at one that fails, is left at a question, or returns a `code` other than 0. An item that
one returns goes to the next: `sips.resize`, `sips.convert`, `sips.rotate` and `files.compress` give the new file. A plugin whose rows come from a setting or a file follows
`plugins/shell.js`: one command, and each row carries its `args`.

A row's `icon` is `{ app: bundleID }`, `{ file: path }`, `{ fileType: uti }`,
`{ symbol: name }` (an SF Symbol), `{ path: imageFile }` or `{ font: name, glyph: text }`
(one glyph of an installed font). A command's `icon` is the same descriptor.

SF Symbol names are the one vocabulary: plugins and commands name SF Symbols, which come with
macOS. An icon theme is a plugin's function from an icon to another icon, or to nothing for
an icon it does not replace: `iconThemes: { "<name>": (icon) => icon or undefined }`. The
setting `quickOpen.iconTheme` names the one in use; with none, icons are drawn as they are.
The kernel puts the replaced icon into the new one as `fallback`, and the host draws the
fallback when it cannot draw the theme's (a kind it does not know, a font that is not
installed). A theme that is missing or throws is a problem shown, and the icons stay.
`plugins/codicons.js` is the model: VS Code's codicons from the font `codicon.ttf`.

A getter that returns a promise gives `undefined` to another getter that reads it through
`ctx`. Two keys from one slow read share the promise in the plugin (`activeTab` in
`plugins/browser.js`).

### Panel

`panel: { title, description, prefix, placeholder, root, icon, value, refresh, every, presenter, items }`
in a declaration. `title` is the plugin's `displayName` when it is left out; `root: true` puts a
row for the panel into the first list, with `value()` beside it. `get` answers at once, so the
plugin holds the state. Each item's command is `<name>.<id>`, stays open and is not in the
palette. `cl.invalidate()` draws an open panel again. A mistake in a panel is a problem shown,
and leaves out the panel only.

| `type` | Fields | Rows |
|---|---|---|
| `status` | `label`, `get` | One line that cannot be picked. |
| `toggle` | `id`, `label`, `get`, `set` | Picking it changes it. |
| `choice` | `id`, `label`, `get`, `set`, `options` (may be a promise) | Picking it asks which. |
| `stepper` | `id`, `label`, `get`, `set`, `step`, `min`, `max` | One row up, one row down. |
| `action` | `id`, `label`, `run`, `value` | Picking it runs it. |
| `sub` | `id`, `label`, `value`, `items` | Opens a panel of its own; `value` is its state on this row. |
| `each` | `id`, `entries`, `label(entry)`, `value(entry)`, `key(entry)`, and `run(entry)` or `items`; `command(entry)`, `palette` | One row for each entry now. `command` can give `{ command, args }` that the pick runs in place of `run`. With `items`, a panel for the entry: its items get the entry as last argument. |
| `from` | `source` | The rows of another source in this place, with their own commands and live values, such as `wiim.panel` of the Spoon WiiM. A source that is not there gives none. |
| `group` | `label`, `items` | The items' rows, with the label before each value. |

`palette: { title, placeholder, empty, current, before }` in an `each` puts the command of each of
its items into the palette, with the argument `entry` that asks for the entry's key: `title` is
what an entry is, such as "Speaker", and `current` a context key with the key of the one to take.
`before(entry, id)` runs first and may return a promise; `false` stops the command.

Every item can have `confirm: (entry) => question`.
Every item takes `icon` and `mnemonic` (for a stepper a list of two; in an `each` a function of
the entry too); `presenter` and `icon` of the panel itself are its pickers' presenter and the
icon of its row in the root. Every item takes `when: (entry) => boolean`; its rows are there only while it holds. A panel's
pickers keep the order written. `refresh` reads the state from outside: it runs when the panel
opens, at most once a second, and every `every` seconds while the panel is shown; the panel
draws what it has and draws again when the read is done. A `set` or `run` may return a
promise: the panel stays open and takes keys meanwhile. `plugins/keepawake.js` is the model
for a small panel, `tests/fixtures/tv.js` for a live one.

Live rows, in one place:
- While a promise of rows is pending, the rows from before stay on screen and can be picked.
  A row that answers typed text therefore says what it answers (`plugins/calculator.js`).
- `cl.invalidate(name)` asks the source again only when a shown picker has it. A level a
  person returns to asks again if its source was invalidated meanwhile.
- Call `cl.invalidate` only when the rows changed. A source that calls it after every read
  never stops asking (`plugins/shortcuts.js` compares first).
- To read again on a timer, start the timer from `rows` and check `cl.isOpen()` when it
  fires (`plugins/processes.js`), or describe a `panel`.
- The kernel drops the rows of a cancelled call, so a test of a plugin's own `signal` check
  calls `rows` directly.

`lib/panel.js` can be called too, by a plugin that changes what comes out:
`panel(cl, { name, ...the fields above })` returns `{ commands, sources, pickers, changed }`, and
`panel.toggle({ … })` and its like write the `type`.

### Tests

`tests/<name>.test.js` uses `setup([plugin("workbench"), plugin("<name>")], { services, settings })`
from `tests/fakehost.js`. It returns `{ kernel, host, problems }`. `host.answers = (command,
args) => ({ stdout })` answers `cl.exec`; `host.execs` records the calls. A person's actions:
`kernel.enter({ query })`, `await tick()`, `await host.type(text)`, `await host.pick(label)`,
`host.highlight(label)`, `kernel.press("cmd+k")`, `await host.escape()`. What is on screen:
`host.labels()`, `host.view`. `host.escape()` in a question goes back one level, and
`kernel.enter()` after it does not start afresh. Expected values come from hand calculation or a known output,
never from the code under test, and each new test is seen failing once on broken code.
