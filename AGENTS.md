# AGENTS.md

This repository has Command Layer, a keyboard launcher for macOS. It is one Spoon for Hammerspoon 2, `CommandLayer.spoon2`, with its plugins, its tests and the tools that make its website. A **plugin** here is a file in `CommandLayer.spoon2/plugins/` that runs inside the launcher. A **Spoon** is a package for Hammerspoon.

## Where things are

| Path | What it has |
|---|---|
| `CommandLayer.spoon2/core/` | the kernel, without Hammerspoon |
| `CommandLayer.spoon2/host/` | everything that calls Hammerspoon's `hs` |
| `CommandLayer.spoon2/plugins/`, `lib/` | one file for each plugin, and helpers that they share |
| `docs/write/reference.md` | the contract between the kernel and its plugins. Search it, as it is long |
| `docs/write/contributing.md` | how to work here, how to write a test, and which page has what |
| `docs/write/style.md` | the style of the documentation and of the comments in plugins |
| `ROADMAP.md` | what is open, by kind: build, fix, decide, check |
| `devdocs/` | the reasons (`design.md`), the decisions by date (`log.md`), and the other notes. Its `README.md` says what each page is for |

## Rules

- `core/` never touches `hs`. What does is in `host/`.
- The kernel names no plugin, list or kind of item.
- A plugin contributes only through its declaration, and everything it does is a command run by id. It calls a tool that does the work.
- A mistake in a user's file is shown to the user, and not only logged.
- Check every `hs.*` call against `types/hammerspoon.d.ts`, which `npm run types` downloads. Hammerspoon 2's API is not Hammerspoon 1's.
- A bug fix has a test that fails without it.
- What a user or a plugin author notices goes into the documentation in the same commit. `docs/write/contributing.md` says on which page.
- A change to the code of a shipped plugin raises its `version` and adds a line under `## Changelog` in the comment at the top of its file. A change to the Spoon raises `version` in `CommandLayer.spoon2/spoon.json`.
- Text is in British English. Titles, settings and ids are American, as in VS Code.

## After a change

```sh
npm run build      # makes init.d.ts
npm run versions   # notes the versions of the plugins
npm run lint
npm run typecheck
npm test           # the kernel and all plugins on a fake host; no Mac is needed
```

Commit the files that `build` and `versions` change. The tests load the Spoons of Spoons2 from a clone beside this one, or from the folder in the variable `SPOONS2`.

`npm run test:app` and `npm run test:keys` need the running Hammerspoon 2 of a user, and the second one takes the keyboard. Run them only if the user asks you to. Never run `hs2` otherwise. What has to be seen on the screen, only the user can check: say what that is.

If you change `init.js`, `spoon.json` or the tools that came with the Spoon template, read [the skill for Spoons](.agents/skills/hammerspoon2-spoons/SKILL.md) first.
