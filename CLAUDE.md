# Command Layer

hub: toolkit
A JavaScript Spoon, not Python: no kind or stage labels.
naming: one spelling per concept, VS Code's.

A keyboard launcher for Hammerspoon 2. Guiding rule: **don't fight the system, ride it.** The layer is a dispatcher: if macOS, a Spoon or a CLI already does something, route to it.
- The contract between kernel and plugins: `devdocs/design.md`. Decisions and findings: `devdocs/log.md`. Todos: `ROADMAP.md`.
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
- Check every `hs.*` call against `types/hammerspoon.d.ts`; Hammerspoon 2's API is not Hammerspoon 1's.

## Facts
- The harness proves the pure logic only. What has to be seen on screen is a ROADMAP item with `done when: seen on screen (owner)`.
- Commit as you go on `main`, one dry sentence each. Never push.
