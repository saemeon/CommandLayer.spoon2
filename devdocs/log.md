# Log

Decisions, done items and findings, newest last. Format:
`## [YYYY-MM-DD] decision|done|finding|revisit | title`.
The Lua launcher's log is in `CommandLayer.spoon`, `devdocs/log.md`; its decisions hold here
unless an entry below revisits them.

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
