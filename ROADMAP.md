# Roadmap
A keyboard launcher for Hammerspoon 2, shaped like VS Code's command palette.

## In progress
## Todo
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Improvements from the awesome-hs2 review](#improvements-from-the-awesome-hs2-review)
- [ ] [Ready to be found](#ready-to-be-found) (owner)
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
- The owner's own Hammerspoon 1 scripts (media control, keyboard layer, TV, menubar): ported outside this repository; Hammerspoon 1 retires after them.

## Topics

### Core
The contract is `devdocs/design.md`, frozen at the git tag `contract-3`. Finished work is in `devdocs/log.md`. Finished plugins are merged without asking, once checked (owner, 2026-12-28).

#### New Terminal in VS Code does nothing
done when: New Terminal, picked with VS Code in front, opens a terminal (owner)
- the menu item is enabled and the click answers true, but no shell starts. The wait added in 0.15.0 is not the cause (`devdocs/log.md`)
- [ ] look at it together with the owner, in a VS Code window without work in it
- [ ] then Go to File…, Toggle Terminal and Toggle Sidebar
- Q: Shall Open in VS Code, Open File at Line…, Clone Repository… and Open Setting… also show while another app is in front?
  - why: they are offered only while VS Code is in front; the Lua launcher offered them everywhere
  - options: (a) everywhere; (b) only in VS Code
  - proposed: (a), they are most useful from another app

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

#### See it on screen
done when: seen on screen: each line below is ticked, or its fault is an item of its own (owner)
- [x] `cmd+r` opens Recent; `cmd+.` opens Context with Brave's page first (2026-12-28)

The launcher itself:
- [x] return on an app's row brings the app forward (2026-12-28)
- [x] `cmd+p` files, `cmd+o` palette; the prefix stays when you type (2026-12-28)
- [x] your own keys `cmd+e`, `cmd+d`, `tab`, `cmd+w` while the launcher is open (2026-12-28)
- [ ] the remote's `f17` and `f19` while the launcher is open
- [x] `?` lists the prefixes and a pick types one (2026-12-28)
- [x] `keybindings ` lists the keys and a pick opens the file (2026-12-28)
- [x] in `awake ` a row keeps its place and its highlight after a pick (2026-12-28)
- [x] `cmd+k` on a project in the question of Open Project shows its actions (2026-12-28)
- [x] with two screens, the launcher opens on the one with the focused window (2026-12-28)
- [x] `"quickOpen.iconTheme": "codicons"` in `settings.json`, then the palette (2026-12-28); the owner stays with Apple's icons
- [x] Show Icon Table opens the page with the glyphs drawn (2026-12-28)

Files, projects and git:
- [x] `files ` finds a file and return opens it; a project opens in VS Code (2026-12-28)
- [x] Open With… on a file: the default app is first and the pick opens it (2026-12-28)
- [x] Open With… for a folder and for several files selected in Finder (2026-12-28)
- [ ] Open With… for a URL (once with Safari)
- [x] Search In… on a project shows lines while you type and opens the right one (2026-12-28)
- [x] Git: Checkout to… asks for a repository and then for one of its branches, and says so (2026-12-28)
- [x] `cmd+k` on a project, Open in lazygit, opens it there (2026-12-28)
- [x] `repos ` lists rows and a pick opens the browser (2026-12-28)
- [x] `prs ` and `issues ` list rows and a pick opens the browser (2026-12-28)
- [ ] `cmd+k` on a repository clones it
- [x] `zoxide ` lists your folders and return opens one (2026-12-28)

Windows and other apps:
- [x] Left Half moves the window you are in; a row of `menus ` runs (2026-12-28)
- [x] with `"windows.provider": "raycast"`: Left Half and Toggle Full Screen (2026-12-28)
- [x] Left Half through `cmd+k` on another window, Move to Next Screen (2026-12-28)
- [ ] the same two with Raycast. Rectangle, yabai and AeroSpace are not on this Mac
- [ ] with WezTerm open its panes are rows and a pick focuses one; with WezTerm closed there are none
- [x] Clipboard History opens Maccy, which stays open. Return copies, as Maccy does alone; its setting Paste automatically makes it paste (2026-12-28)
- [x] the two Raycast rows and Search Snippets open Raycast (2026-12-28)
- [x] a pane of System Settings opens (2026-12-28)
- [ ] a shortcut of the Shortcuts app runs (you have none yet)
- [x] `processes ` fills and moves every 2 seconds (2026-12-28)
- [ ] an SSH host connects in the terminal and in the editor
- [x] `brew install wget` shows one row, Brew: Install wget (2026-12-28)
- [x] Hammerspoon: Open Settings and Open Console (2026-12-28)

Browser and web:
- [x] `tabs ` lists your tabs and a pick goes to one (2026-12-28)
- [ ] `bookmarks ` and `history ` list rows and a pick opens one, once Hammerspoon 2 has Full Disk Access; left off for now (owner, 2026-12-28)
- [ ] `media ` shows your own media menu with the right states of the speaker and the TV
- [x] a link in `quicklinks.links` opens (2026-12-28)
- [ ] with a file in `sites/`: a key command reaches the page in Brave and a `js` command runs; with "Allow JavaScript from Apple Events" off, the alert says where to turn it on
- [x] `webview.open` shows a page in the middle with the focus, a second page replaces it, escape closes it and the focus goes back (2026-12-28)

Text, sound and calculation:
- [x] `2+3*4` gives `14` (2026-12-28)
- [x] a word selected in TextEdit is a row in `cmd+.`, and Look Up or Search the Web acts on it (2026-12-28)
- [x] Copy on that word (2026-12-28)
- [x] Copy Path copies three lines for three files selected in Finder (2026-12-28)
- [x] Play/Pause acts on a player (2026-12-28)
- [x] the track commands act on a player (2026-12-28)
- [x] Set Output Device… lists your devices with Current on the right one (2026-12-28)
- [ ] with the cursor in a password field: Emoji & Symbols and a screen capture press no key and an alert names the app; Play/Pause gives an alert, and does the music react?

Your own files:
- [x] a command in `shell.commands` in `settings.json` is a row and runs (2026-12-28)
- [ ] a row from `spoons.methods` runs with a real Spoon
- [ ] a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager
- [x] with `urlhandler.enabled` and a harmless command listed, its URL runs it and an unlisted one is refused (2026-12-28)

- Q: Will you allow Hammerspoon 2 to control Finder and Terminal when macOS asks?
  - why: Finder's selection and `terminal.run` in Terminal.app go through AppleScript. macOS's prompt takes the focus and closes the launcher once. Brave's page already shows in Context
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

#### Plugin: Safari tabs
done when: `tests/browser.test.js` covers Safari's tabs listed and selected through AppleScript (`set current tab`), asked only while Safari is in front
- Lua: `browser.lua` (`switchScript`, the Safari branch)
- uses: `cl.exec` (`osascript`), late rows with `cl.invalidate`
- reference: `plugins/browser.js`

#### Plugin: developer
done when: `tests/developer.test.js` covers Show Logs, Set Log Level…, Inspect Context Keys (the keys and their values now, as rows) and Show Performance
- Lua: `developer.lua` (150 lines)
- uses: `cl.getCommands`, context, a picker of rows; a way to read every context key (`cl.getContextKeys`), which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first

#### Plugin: rerun
done when: `tests/rerun.test.js` covers Run Last Command Again and Run Recent Command…, each with the arguments the command had
- Lua: `rerun.lua` (105 lines)
- uses: a record of each run command with its arguments, which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first
- needs too: a small store per plugin that is kept across reloads
- Q: Shall a folder opened from another list or with `cmd+k` also count as a visit for zoxide?
  - why: the Lua launcher counted those; here only a pick in `zoxide ` counts, as a plugin cannot see picks made elsewhere
  - options: (a) add a hook for "a row was picked" to the core; (b) leave it
  - proposed: (b) for now, and (a) together with this plugin, which needs a similar record

#### Plugin: settings
done when: `tests/settings.test.js` covers a Settings picker that lists every plugin and every setting with its value now and its description, and opens `settings.json` on a pick
- Lua: `settings.lua` (160 lines)
- uses: the settings schema (`cl.getConfiguration`), which `cl` does not expose yet; `workbench.openSettings`
- reference: `plugins/workbench.js`
- note: the Lua original flips switches. `devdocs/design.md` says the launcher does not write the person's files, so this item is the read-only list. Propose the missing `cl` member in a `Q!:` first

#### Plugin: tasks
done when: `tests/tasks.test.js` covers the tasks of `tasks.json` in the person's folder (VS Code's shape) as rows run in the terminal, Open User Tasks, and a mistake in the file as a problem
- Lua: `tasks.lua` (156 lines)
- uses: `cl.host.readUserFile`, `lib/jsonc.js`, `cl.problem`, `terminal.run`
- reference: `plugins/workbench.js` (`openUserFile`), `plugins/git.js` (`inTerminal`)

#### Plugin: vscodebridge
done when: `tests/vscodebridge.test.js` covers the commands answered by the Command Layer extension in VS Code (Quick Open, Find in Files, Run Command…, Run Task…), off unless `vscodebridge.enabled` is set
- Lua: `vscodebridge.lua` (140 lines), `behaviour.md` "the VS Code bridge"
- uses: `configurationDefaults` (`"vscodebridge.enabled": false`), commands with `when`, `cl.exec` or `cl.host.open` with a `vscode://` URL
- reference: `plugins/editor.js`
- note: a default of `false` for `<name>.enabled` does not keep the kernel from loading a plugin; check the setting as `plugins/urlhandler.js` does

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
