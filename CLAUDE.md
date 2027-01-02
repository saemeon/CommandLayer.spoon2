# Command Layer

hub: toolkit
A JavaScript Spoon, not Python: no kind or stage labels.
naming: one spelling per concept, VS Code's. Titles, setting names and ids are American, as there (`tests/names.test.js`); descriptions and documentation are British.

A keyboard launcher for Hammerspoon 2. Guiding rule: **don't fight the system, ride it.** The layer is a dispatcher: if macOS, a Spoon or a CLI already does something, route to it.
- The contract between kernel and plugins: `docs/write/reference.md`; the reasons behind it: `devdocs/design.md`. Decisions and findings: `devdocs/log.md`. Todos: `ROADMAP.md`.
- The README is for people and stays short; detail goes to `docs/`. Only what is written by hand is stored. The pages of the plugins and Spoons, the lists and the settings are made for the website (`npm run docs`), from the plugins, Spoons2 and awesome-hs2, so link to their address there. The text of a plugin is the comment at the top of its file, that of a Spoon is in the Spoon.
- The Lua launcher it replaces is `~/Git/Commandlayer.spoon` (read-only reference).
- Spoon conventions and the template's tooling: @AGENTS.md

## Commands
- `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`

## Boundary rules
- `core/` never touches `hs`; everything that does is in `host/`. The Node tests run `core/` and the plugins against a fake host.
- The kernel names no plugin, picker or item kind.
- A plugin contributes through its declaration only, and every action is a command run by id.
- A feature dispatches to an existing tool and implements no command logic of its own.
- A mistake in a person's file is a problem shown to them, not a log line.
- A change that a user or a plugin author notices goes into the documentation in the same commit: what belongs to one plugin in the comment at the top of its file, what is general on the page of its topic (the table in `docs/write/contributing.md`, "The documentation"). Each page can be read alone: repeat the few lines that a reader needs there, explain details in one place and link to it.
- The documentation follows `docs/write/style.md`, not ASD-STE100: its words, its kinds of pages and its rules, also in the comments of plugins.
- A change to a shipped plugin's code raises its `version` and adds a line under `## Changelog` in its comment; `npm run versions` refuses otherwise.
- Check every `hs.*` call against `types/hammerspoon.d.ts`; Hammerspoon 2's API is not Hammerspoon 1's.

## Facts
- The harness proves the pure logic only. What has to be seen on screen is a ROADMAP item with `done when: seen on screen (owner)`.
- Commit as you go on `main`, one dry sentence each. Never push.
