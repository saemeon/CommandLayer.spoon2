# Design

The contract between the kernel and its plugins, as agreed on 2026-12-28. Reasons and
rejected options are in [log.md](log.md). This page is a proposal until the kernel exists;
after that the code and its generated reference win.

## Goal

A keyboard launcher for macOS on Hammerspoon 2. It keeps VS Code's vocabulary: commands run
by id, `when` clauses over context keys, `settings.json` and `keybindings.json`, pickers with
prefixes. It dispatches to tools that exist and implements no command logic of its own.

It replaces the Lua launcher `CommandLayer.spoon` (Hammerspoon 1). Nothing of that code is
ported line by line.

## Layout

```
CommandLayer.spoon2/        the Spoon; only this folder is installed
  init.js  spoon.json
  core/                     the kernel; never touches `hs`
  host/                     everything that touches `hs`: chooser, hotkeys, tasks, files
  lib/                      helpers plugins import: the panel helper, the vendored fzf port
  plugins/                  one file per plugin
tests/                      Node tests of core/ and of plugins against a fake host
devdocs/                    this page, log.md, memory.md
```

A person's files are in `~/.config/Hammerspoon2/commandlayer/`: `settings.json`,
`keybindings.json` and `plugins/`. The Spoon has one property of its own, `userDir`.

## Concepts

| Concept | Meaning |
|---|---|
| Item | A thing with a `kind`: app, folder, window, number. Every row is an item. |
| Command | An action run by id, with declared arguments. |
| Source | One function that returns rows. |
| Picker | A list you open: a title, a prefix, the sources that feed it, sections. Pure data. |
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

- `cmd+k` on a matching row offers the command, with the row given.
- Picked from the palette, the command asks for the item.

Any plugin can add commands for another plugin's kinds, and add kinds.

## The argument loop

For each missing argument the kernel tries, in order:

1. A value that was given: a keybinding's `args`, or the row `cmd+k` was pressed on.
2. The typed text, if the argument takes it.
3. The current item from context, if the argument prefers it.
4. A picker that asks.

Escape steps back one argument and leaves from the first. A command may ask for
confirmation as a last step. In code this is one `async` loop.

## Sources

```js
rows(query, ctx, signal)  // returns an array, or a promise of one
```

- `mode: "list"`: asked once per open; the kernel filters the rows as you type.
- `mode: "search"`: asked on each keystroke; the earlier call is cancelled through `signal`.
- `cl.invalidate(name)`: the rows changed. If an open picker shows the source, the kernel
  asks again and redraws, and keeps the highlighted row.

`invalidate` covers late rows (calculator, app menus), live rows (processes) and panel state.

## Pickers

A picker is data, accepted in the same shape from a plugin's `pickers` and from
`settings.json`. A plugin ships its own; settings change one (prefix, sections, off) or add
one. Rows join a picker by naming it.

## Context

A plugin declares keys, each with a getter that returns a value or a promise, and an optional
`when`. The kernel takes one snapshot per open, before the chooser shows. A key is computed
only if a `when` or a source of the open picker uses it. A key that resolves late invalidates
the sources that use it.

## `when`

VS Code's syntax over context keys: `==`, `!=`, `=~`, `!`, `&&`, `||`, parentheses, a bare
key, `in`, `not in`, and numeric comparison. `=~` takes a JavaScript regular expression.

## Settings and keybindings

- `settings.json` and `keybindings.json` are JSON with comments, in VS Code's shape:
  flat `"<plugin>.<key>"` settings, and `{ key, command, args, when }` bindings.
- The launcher reads them, reports mistakes in one alert, and reloads on save. It does not
  write them. A generated JSON Schema gives completion in an editor.
- `global: true` marks a chord that works while the launcher is closed. Chords inside a
  picker are active while one is open.
- The Spoon exports one action, `enter`, with `alt+space` as its suggested hotkey.

## Matching and ranking

Matching is the vendored JavaScript port of fzf, synchronous. Ranking is match score with
frecency, zoxide's algorithm. Neither is a plug point.

## The panel helper

`lib/panel.js` turns a description into pickers and rows for state that is shown and
changed: `status`, `toggle`, `choice`, `stepper` and `group`. It produces ordinary
declarations and is not part of the kernel.

## Other Spoons

One plugin reads the `bindings` of every loaded Spoon and offers each action as a command.
A specific plugin is written only where rows or state are wanted.

## Not in v2

Profiles, an in-launcher settings and keybindings editor, swappable matchers and rankers,
a webview presenter, highlighting of matched letters (the chooser cannot draw it).
