# Roadmap
A keyboard launcher for Hammerspoon 2, shaped like VS Code's command palette.

## In progress
- [ ] [Spike in the app](#spike-in-the-app)
## Todo
- [ ] [Host and first launch](#host-and-first-launch)
- [ ] [Daily set](#daily-set)
- [ ] [Plugin items for workers](#plugin-items-for-workers)
## Review
- [ ] [Repository setup](#repository-setup)
- [ ] [Kernel](#kernel)
## Ideas
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change.
- An in-launcher editor for settings and keybindings.
- The owner's own Hammerspoon 1 scripts (media control, keyboard layer, TV, menubar): ported outside this repository; Hammerspoon 1 retires after them.

## Topics

### Core
The contract is `devdocs/design.md`. Built in the coordinating session.

#### Repository setup
done when: `npm run lint`, `npm test` and `npm run typecheck` pass with `CommandLayer.spoon2/` in place of the two example Spoons
- [x] repository from the template, settings on GitHub
- [x] design, log and roadmap written
- [x] `CommandLayer.spoon2/` with `spoon.json` and an empty `init.js`; example Spoons removed
- [x] README introduction, LICENSE copyright line, CLAUDE.md

#### Spike in the app
done when: each unknown below has a measured answer in `devdocs/log.md`
- [ ] chooser with 1,500 rows: time from key to rows on screen
- [ ] fzf port inside Hammerspoon 2: time per keystroke, JIT on or off
- [ ] does a hotkey bound while the chooser is open win over `tab`, `cmd+k`, `cmd+1`, escape
- [ ] escape against a click on another app: can the two be told apart
- [ ] `getMenuItems()` on an app with large menus: how long it blocks
- [ ] listing loaded Spoons at runtime
- Q!: Grant Hammerspoon 2 Accessibility in System Settings.
  - why: hotkeys, menus and window reads need it, and only the owner can grant it
  - options: done | later | drop
  - proposed: done

#### Kernel
done when: the Node tests cover commands, `when`, the argument loop, sources with `list`, `search` and `invalidate`, pickers, settings and keybindings, and pass
- [x] registries: commands, sources, pickers, context keys, settings
- [x] `when` parser and evaluator
- [x] picker session: open, query, pick, back, nested pickers
- [x] argument loop
- [x] matching (vendored fzf) and frecency
- [x] settings and keybindings: JSONC reading, defaults, problems
- [x] plugin loading, a plugin switched off leaves nothing behind

#### Host and first launch
done when: seen on screen: `cmd+space` opens the launcher in Hammerspoon 2 and return on an app's row brings it forward (owner)
- [ ] chooser presenter, hotkeys, tasks, files, alerts
- [ ] `init.js`: `start`, `stop`, `shutdown`, `bindings.enter`
- [ ] apps plugin
- [ ] Command Layer switched off in `~/.hammerspoon/init.lua` when v2 first opens

#### Daily set
done when: seen on screen: one command of each plugin below runs from the launcher (owner)
- [ ] files
- [ ] projects
- [ ] git
- [ ] windows
- [ ] system
- [ ] app menus
- [ ] browser
- [ ] `lib/panel.js`, proven by one plugin with state

### Plugins for workers

#### Plugin items for workers
done when: every plugin of the Lua launcher that is not in the daily set is a `####` item here with its own `done when`, the contract part it uses and the closest reference plugin
The Lua launcher's 53 extensions are the list. Written when the daily set works, so the
items point at real reference plugins.
