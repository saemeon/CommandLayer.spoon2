# Command Layer

hub: toolkit
A JavaScript Spoon, not Python: no kind or stage labels.
naming: one spelling per concept, VS Code's (`tests/names.test.js`).

A keyboard launcher for Hammerspoon 2. Guiding rule: **don't fight the system, ride it.** The layer is a dispatcher: if macOS, a Spoon or a CLI already does something, route to it.
- Where things are, the rules of the code and the checks after a change: @AGENTS.md. Here is only what it does not say. Todos: `ROADMAP.md`.
- The README is for people and stays short; detail goes to `docs/`. Only what is written by hand is stored. The pages of the plugins and Spoons, the lists and the settings are made for the website (`npm run docs`), from the plugins, Spoons2 and awesome-hs2, so link to their address there. The text of a plugin is the comment at the top of its file, that of a Spoon is in the Spoon.
- The Lua launcher it replaces is `~/Git/Commandlayer.spoon` (read-only reference).

## Rules
- A feature dispatches to an existing tool and implements no command logic of its own.
- What belongs to one plugin is documented in the comment at the top of its file, what is general on the page of its topic. Each page can be read alone: repeat the few lines that a reader needs there, explain details in one place and link to it.
- The documentation follows `docs/write/style.md`, not ASD-STE100, also in the comments of plugins.

## Facts
- The harness proves the pure logic only. What has to be seen on screen is a ROADMAP item with `done when: seen on screen (owner)`.
- Commit as you go on `main`, one dry sentence each. Never push.
