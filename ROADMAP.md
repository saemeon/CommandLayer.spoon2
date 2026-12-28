# Roadmap
A keyboard launcher for Hammerspoon 2, shaped like VS Code's command palette.

## In progress
## Todo
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Improvements from the awesome-hs2 review](#improvements-from-the-awesome-hs2-review)
- [ ] [Ready to be found](#ready-to-be-found) (owner)
- [ ] [Switch media control over](#switch-media-control-over) (owner)
## Review
- [ ] [See it on screen](#see-it-on-screen) (owner)
## Ideas
- In a Yes/No question `cmd+k` counts as No, as every key with a command does. It should do nothing there.
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change. The view already carries the positions.
- A detail pane beside the rows (a preview of the highlighted row), tags beside a row, a grid: presenter work. The view gets a field when a presenter draws it. Two listed Spoons do it with `chooser.onSelectionChange` and an `hs.canvas` beside the chooser: Clipboard (blagerweij) in about 15 lines, ClipHistory (znull) with a wait of 0.25 s before the first preview.
- List the Spoon on https://github.com/hugoh/awesome-hs2 once it is ready for others. Until then stay compatible with what the list and its Spoons expect (layout, `spoon.json`, README, licence). Adding the entry is a public step: the owner decides. It goes in `data/spoons.yaml` there, category `launchers`; the Spoon must be public and installable with `hs.spoons.use()`. A job of theirs looks for the topic `hammerspoon2-spoon` twice a month, so it may be found before.
- The icons as a grid inside the launcher: a presenter drawn with `hs.canvas` or `hs.ui`, chosen for one picker, which needs "a presenter for one picker" in the core first. The table exists as an HTML page (Show Icon Table).
- A presenter on `hs_menu-gt` (dmgerman/hammer2spoons): a grid of tiles with a letter under each, and the same menu on a Stream Deck through `hs_streamdeckMenus-gt`. It has no typed search, so it fits a fixed list (a row's actions, a panel) and needs "a presenter for one picker" first. `hs_interactive-gt` is a command registry: its `commands()` as rows, run with `callInteractively`, fits a `{ list, pick }` entry of `spoons.methods`. Read from their code and readme, not run (`devdocs/log.md`).
- A presenter for one picker: an optional `presenter` field on a picker, falling back to the active one. To build when a real plugin needs it.
- An in-launcher editor for settings and keybindings.
- Icon themes beyond codicons: each is a table in a plugin like `plugins/codicons.js`. The four window corners have no codicon and keep their SF Symbol.
- Tests for `host/` and `init.js` with `hs2-mock` (github.com/hugoh/hs2-mock, MIT, one author), as a devDependency with a pinned version. Its chooser mock lacks `refreshChoices`, `selectedRow`, `query` and more that `host/presenter.js` uses, so it fits the small services only.
- A sign that a command is still running (AppLauncher.spoon2 shows a menu bar dot after 0.2 s). The launcher no longer waits for a slow command that stays, so no time limit is needed; only the sign is open.
- Focusing a running app with `app.activate(true)` and using `launchOrFocus` only when it is not running or has no window, as AppLauncher.spoon2 does. Compare the two in the app before changing `host/services/applications.js`.
- Right-click on a row shows its actions (`chooser.contextMenu`, `onContextMenuSelect`).
- The path of the open document in `context ` (`AXDocument` of the focused window), as CopyPath does.
- Selected text through a copy when Accessibility gives none, with the clipboard put back after, as ReadAloud does.
- Rows for VPN connections (`scutil --nc`), for running Claude Code sessions (`claude agents --json`) and for menu bar extras (`AXExtrasMenuBar`; an app that does not answer costs 1.5 s).
- The connection type (USB, Bluetooth) beside each audio device.
- A context key for "in a meeting", as WatchForMeeting has.
- A console script for the on-screen checks, like AppLauncher.spoon2's `smoke.js`: it sets up each check and says what should be seen.
- The owner's other Hammerspoon 1 scripts (keyboard layer, browser remote, menubar): ported outside this repository; Hammerspoon 1 retires after them.
- `cl.lib(name)` for a private plugin, which now has to name `lib/` by the repository's path. Panel items with `icon`, `confirm`, `after` and `palette`. Both came up with the private media control plugin.

## Topics

### Core
The contract is `devdocs/design.md`, frozen at the git tag `contract-3`; since then only the optional row field `first` was added. Finished work is in `devdocs/log.md`. Finished plugins are merged without asking, once checked (owner, 2026-12-28).

#### New Terminal in VS Code does nothing
done when: New Terminal, picked with VS Code in front, opens a terminal (owner)
- the menu item is enabled and the click answers true, but no shell starts. The wait added in 0.15.0 is not the cause (`devdocs/log.md`)
- [ ] look at it together with the owner, in a VS Code window without work in it
- [ ] then Go to File…, Toggle Terminal and Toggle Sidebar

#### A key panel that any plugin can fill
done when: a plugin can show its actions as a panel of icons, each with its key under it; one press acts and the panel stays; seen on screen with media control, its first user (owner)
Asked by the owner (2026-12-28), as a general presenter and as a design question before it is built: their split keyboard has few keys, and media control now needs arrows or typing.
- [ ] try in the app whether an `hs.canvas` panel takes single keys through `hs.hotkey.createModal` (it has press, release and repeat) without leaving the app in front
- [ ] a picker's optional `presenter`, and an optional `key` on a row or a panel item; both widen the contract
- [ ] the panel presenter: icon, key, name and state (volume); escape closes it, or goes back from a sub-panel
- [ ] keys for the private media control plugin
- Q!: How shall the key panel be made?
  - why: it is the first picker that is not a list, so it sets how others are done
  - options: (a) a presenter of our own, chosen per picker, so `keepawake` and a row's actions can use it later; (b) `hs_menu-gt` of dmgerman, which also drives a Stream Deck but adds a Spoon to install; (c) keep the list and let single letters pick its rows, the smallest change, with no icons grid
  - proposed: (a)

#### Improvements from the awesome-hs2 review
done when: each is built with a test, or dropped with a reason in `devdocs/log.md`
Taken from the code of other Spoons, which was read and not run (`devdocs/log.md`, "Spoons worth using").
- [ ] menu shortcuts beside the rows of `menus `: walk `AXMenuBar` through `hs.ax` and read `AXMenuItemCmdChar`, `AXMenuItemCmdGlyph` and `AXMenuItemCmdModifiers`, with a limit on nodes and time. KSheet uses 4,000 nodes and 5 s
- [ ] windows: recent-use order, minimised and other Spaces through `hs.windowfilter`, `filter.windows("focusedLast")`. Keep one listener so the filter goes on observing, allow the role `AXDialog` (minimised windows report it), say "minimised" in the description, skip apps that are slow to answer
- [ ] windows: `focused()` checks `isStandard`, since it can be Finder's desktop; `focus()` then `raise()`
- [ ] keepawake through `hs.power.preventSleep` in place of a `caffeinate` child, which may outlive a crash; `currentAssertions()` in place of reading `pmset`; keep the end time across a reload
- [ ] processes: CPU from the difference in `time=` between two reads, as `%cpu` of `ps` is an average over up to a minute; check start time and name before a signal, as a process id can be reused
- [ ] `system.paste` waits until no modifier is down (`hs.eventtap.currentModifiers()`), for a key that runs it from outside the launcher
- [ ] glyph colour from `hs.hostinfo.interfaceStyle()`; chord symbols (⌃⌥⇧⌘) in place of the raw chord

#### Ready to be found
done when: the README on GitHub shows the launcher in a screenshot (owner)
- Q: Have you pushed the local commits?
  - why: GitHub and the awesome-hs2 list read the remote, and agents never push
  - options: done | later | drop
- Q: Will you take a screenshot of the launcher for the README?
  - why: it shows what the Spoon is at a glance; the picture must hold nothing private
  - options: done | later | drop

#### Switch media control over
done when: the volume keys and the remote work through Hammerspoon 2, and Hammerspoon 1 no longer loads its media control (owner)
The plugin is private, in the `plugins/` folder of the person's files, and it is loaded with its keys off.
- [ ] `media ` shows the right states of the speaker, the TV and the server; then one harmless action of each
- [ ] in Hammerspoon 1's `init.lua`, comment out `media_control` and its menu bar group, and reload it
- [ ] `"mediacontrol.volumeKeys": true` and `"mediacontrol.remoteKeys": true` in `settings.json`; then the volume keys, held too, and the remote's three keys
- [ ] the remote's `f19` shows a row's actions while the launcher is open
- Q: Does the remote's Back key (`f17`) go back one level, and nothing else, while the launcher is open?
  - why: Hammerspoon 1's browser remote also binds it, and was not ported; its Search key still opens the old launcher
  - options: done | later | drop

#### See it on screen
done when: seen on screen: each line below is ticked, or its fault is an item of its own (owner)

Files, projects and git:
- [ ] Open With… for a URL (once with Safari)
- [ ] `cmd+k` on a repository clones it

Windows and other apps:
- [ ] with `"windows.provider": "raycast"`: Left Half through `cmd+k` on another window, Move to Next Screen. Rectangle, yabai and AeroSpace are not on this Mac
- [ ] with WezTerm open its panes are rows and a pick focuses one; with WezTerm closed there are none
- [ ] a shortcut of the Shortcuts app runs (you have none yet)
- [ ] a task in `tasks.json` (Open User Tasks makes the file) runs in the terminal
- [ ] with `"vscodebridge.enabled": true`: Find in Files and Go to File open in VS Code, which asks once
- [ ] an SSH host connects in the terminal and in the editor

Browser and web:
- [ ] `bookmarks ` and `history ` list rows and a pick opens one, once Hammerspoon 2 has Full Disk Access; left off for now (owner, 2026-12-28)
- [ ] with Safari in front `tabs ` lists its tabs and a pick goes to one
- [ ] with a file in `sites/`: a key command reaches the page in Brave and a `js` command runs; with "Allow JavaScript from Apple Events" off, the alert says where to turn it on

Text, sound and calculation:
- [ ] with the cursor in a password field: Emoji & Symbols and a screen capture press no key and an alert names the app; Play/Pause gives an alert, and does the music react?

Your own files:
- [ ] a row from `spoons.methods` runs with a real Spoon
- [ ] a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager

- Q: Will you allow Hammerspoon 2 to control Terminal when macOS asks?
  - why: `terminal.run` in Terminal.app goes through AppleScript. macOS's prompt takes the focus and closes the launcher once. Finder and Brave are allowed already
  - options: done | later | drop
- Q: Shall `quicklinks.links` ship the six searches the Lua launcher had as defaults?
  - why: none ship, so the plugin shows nothing until you add links to `settings.json`
  - options: (a) ship the six; (b) ship none and you add your own
  - proposed: (a), they are data and you can remove them

### Plugins
One item per plugin that is not built yet. A worker takes one item. The first seven come from the Lua launcher.

How to do an item:
- Run `npm run typecheck` first: it downloads `types/hammerspoon.d.ts`, and two tests are skipped without it.
- Read `devdocs/design.md` (the Reference section is the contract) and the reference plugin named in the item, with its test.
- Read the Lua original, `~/Git/Commandlayer.spoon/extensions/<name>.lua`, and its part of `~/Git/Commandlayer.spoon/docs/behaviour.md`. Port the behaviour, not the code: keep the alerts the Lua original shows for a wrong input (no folder, nothing selected). The Lua repository is read-only.
- Write `CommandLayer.spoon2/plugins/<name>.js` and `tests/<name>.test.js`. A plugin that needs Hammerspoon adds `CommandLayer.spoon2/host/services/<name>.js` and checks each `hs.*` call against `types/hammerspoon.d.ts`.
- Every item's `done when` also means: each new test was seen failing once on broken code, and `npm test`, `npm run lint` and `npm run typecheck` pass.
- If the contract does not fit, write a `Q!:` on the item with a proposal and stop. Do not change `core/`.
- What has to be seen on screen is reported to the coordinator, who asks the owner.

#### Plugin: browser session files and favicons
done when: `tests/browser.test.js` covers tabs read from Chromium's `Sessions/Session_*` file (format versions 1 and 3; any other is one problem) with no Automation permission, and a row's icon from the `Favicons` database
- Lua: `extensions/browser/session.lua`, `browser.lua` (favicons)
- uses: a `list` source with kept rows, a host service that reads a binary file, `cl.exec` (`sqlite3`), icon `{ path }`
- reference: `plugins/browser.js` (tabs through AppleScript, which this replaces for Chromium)
- note: needs a golden fixture of a session file; check first that `hs.fs` can read bytes

#### Plugin: developer
done when: `tests/developer.test.js` covers Show Logs, Set Log Level…, Inspect Context Keys (the keys and their values now, as rows) and Show Performance
- Lua: `developer.lua` (150 lines)
- uses: `cl.getCommands`, context, a picker of rows; a way to read every context key (`cl.getContextKeys`), which `cl` does not have yet
- reference: `plugins/workbench.js`
- Q!: Shall `cl` get `getContextKeys(ctx)`, `setLogLevel(level)` and `performance()`?
  - why: Developer shows the context keys, the log level and the slowest sources, and `cl` gives none of them
  - options: (a) all three; (b) the context keys only; (c) drop the plugin
  - proposed: (a)

#### Plugin: rerun
done when: `tests/rerun.test.js` covers Run Last Command Again and Run Recent Command…, each with the arguments the command had
- Lua: `rerun.lua` (105 lines)
- uses: a record of each run command with its arguments, which `cl` does not have yet
- reference: `plugins/workbench.js`
- Q!: Shall a plugin's declaration get a hook `picked(row)`, called after a row was picked?
  - why: Rerun has to know each picked command and its arguments; the Lua launcher had this hook
  - options: (a) add the hook; (b) drop the plugin
  - proposed: (a); it answers the zoxide question below too
- Q: Shall a folder opened from another list or with `cmd+k` also count as a visit for zoxide?
  - why: the Lua launcher counted those; here only a pick in `zoxide ` counts, as a plugin cannot see picks made elsewhere
  - options: (a) add a hook for "a row was picked" to the core; (b) leave it
  - proposed: (b) for now, and (a) together with this plugin, which needs a similar record

#### Plugin: settings
done when: `tests/settings.test.js` covers a Settings picker that lists every plugin and every setting with its value now and its description, and opens `settings.json` on a pick
- Lua: `settings.lua` (160 lines)
- uses: the settings schema (`cl.getConfiguration`), which `cl` does not expose yet; `workbench.openSettings`
- reference: `plugins/workbench.js`
- note: the Lua original flips switches. `devdocs/design.md` says the launcher does not write the person's files, so this item is the read-only list.
- Q!: Shall `cl` get `getConfiguration()`, which gives every setting with its value, default and description?
  - why: the list is made of it, and the kernel already has it for `settings.schema.json`
  - options: (a) add it; (b) drop the plugin, as `settings.schema.json` gives the same in VS Code
  - proposed: (a)

#### Plugin: zotero
done when: `tests/zotero.test.js` covers a search of the Zotero library through its local interface, opening the PDF of a row and copying its citation key, and no rows when Zotero is not running
- new, not in the Lua launcher. Noted only: the owner decides when it starts (2026-12-28)

#### Plugin: calendar
done when: `tests/calendar.test.js` covers the next events as rows, joining the meeting link of an event, and adding a reminder from typed text
- new, not in the Lua launcher. Noted only: the owner decides when it starts (2026-12-28)
- uses: `hs.eventkit` in a host service; macOS asks for access to calendars and reminders

#### Plugin: screen text
done when: `tests/screentext.test.js` covers a selected part of the screen whose text is copied, and an alert when there is no text
- new, not in the Lua launcher. Noted only: the owner decides when it starts (2026-12-28)
- uses: `screencapture -i`, `hs.ocr.recognizeText` in a host service
