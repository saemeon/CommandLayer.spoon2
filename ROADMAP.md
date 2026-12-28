# Roadmap
A keyboard launcher for Hammerspoon 2, shaped like VS Code's command palette.

## In progress
## Todo
- [ ] [Findings from the awesome-hs2 review](#findings-from-the-awesome-hs2-review)
## Review
- [ ] [Enabling plugins](#enabling-plugins) (owner)
- [ ] [Core gaps and the presenter](#core-gaps-and-the-presenter) (owner)
- [ ] [Daily set](#daily-set) (owner)
- [ ] [Plugin items for workers](#plugin-items-for-workers)
- [ ] [Repository setup](#repository-setup)
- [ ] [Kernel](#kernel)
- [ ] [Spike in the app](#spike-in-the-app)
- [ ] [Host and first launch](#host-and-first-launch) (owner)
## Ideas
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change. The view already carries the positions.
- A detail pane beside the rows (a preview of the highlighted row), tags beside a row, a grid: presenter work. The view gets a field when a presenter draws it. Two listed Spoons do it with `chooser.onSelectionChange` and an `hs.canvas` beside the chooser (`devdocs/awesome-hs2-review.md`, finding 6).
- List the Spoon on https://github.com/hugoh/awesome-hs2 once it is ready for others. Until then stay compatible with what the list and its Spoons expect (layout, `spoon.json`, README, licence). Adding the entry is a public step: the owner decides.
- The icons as a grid inside the launcher: a presenter drawn with `hs.canvas` or `hs.ui`, chosen for one picker, which needs "a presenter for one picker" in the core first. The table exists as an HTML page (Show Icon Table).
- A presenter on `hs_menu-gt` (dmgerman/hammer2spoons): a grid of tiles with a letter under each, and the same menu on a Stream Deck through `hs_streamdeckMenus-gt`. It has no typed search, so it fits a fixed list (a row's actions, a panel) and needs "a presenter for one picker" first. `hs_interactive-gt` is a command registry: its `commands()` as rows, run with `callInteractively`, fits the `{ list, pick }` entry proposed for `spoons.methods`. Read from their code and readme, not run (`devdocs/log.md`).
- A presenter for one picker: an optional `presenter` field on a picker, falling back to the active one. To build when a real plugin needs it.
- An in-launcher editor for settings and keybindings.
- Icon themes beyond codicons: each is a table in a plugin like `plugins/codicons.js`. The four window corners have no codicon and keep their SF Symbol.
- Tests for `host/` and `init.js` with `hs2-mock` (github.com/hugoh/hs2-mock, MIT, one author), as a devDependency with a pinned version. To try after the core is settled; check first that its `hs.chooser` mock covers what `host/presenter.js` uses.
- A sign that a command is still running (AppLauncher.spoon2 shows a menu bar dot after 0.2 s). The launcher no longer waits for a slow command that stays, so no time limit is needed; only the sign is open.
- Focusing a running app with `app.activate(true)` and using `launchOrFocus` only when it is not running or has no window, as AppLauncher.spoon2 does. Compare the two in the app before changing `host/services/applications.js`.
- A console script for the on-screen checks, like AppLauncher.spoon2's `smoke.js`: it sets up each check and says what should be seen.
- github.com/hugoh/awesome-hs2 lists Hammerspoon 2 Spoons: a source of test cases for the bridge to other Spoons.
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
- [x] chooser with 1,500 rows: time from key to rows on screen
- [x] fzf port inside Hammerspoon 2: time per keystroke, JIT on or off
- [x] does a hotkey bound while the chooser is open win over `tab`, `cmd+k`, `cmd+1`, escape
- [x] escape against a click on another app: can the two be told apart
- [x] `getMenuItems()` on an app with large menus: how long it blocks
- [x] listing loaded Spoons at runtime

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
- [x] chooser presenter, hotkeys, tasks, files, alerts
- [x] `init.js`: `start`, `stop`, `shutdown`, `bindings.enter`
- [x] apps plugin
- [x] Command Layer switched off in `~/.hammerspoon/init.lua` when v2 first opens

#### Daily set
done when: seen on screen: one command of each plugin below runs from the launcher (owner)
- [x] files (`files `, recent files, search by name, Finder's selection)
- [x] projects (VS Code's Open Recent, then zoxide's git folders)
- [x] git (23 commands, with those that choose a branch or a stash)
- [x] windows (list, focus, 14 layouts, next screen; Hammerspoon's own moves only)
- [x] system (open, reveal, copy, paste, lock, Emoji & Symbols, screenshots)
- [x] app menus (`menus `, late rows)
- [x] browser (`tabs `, `bookmarks `, typed URLs, web search)
- [x] `lib/panel.js`, proven by `plugins/keepawake.js` (`awake `)
- also built, because the others dispatch to them: `plugins/editor.js`, `plugins/terminal.js`
- Q: Will you allow Hammerspoon 2 to control Brave, Finder and Terminal when macOS asks?
  - why: tabs, Finder's selection and `terminal.run` in Terminal.app go through AppleScript. The first open of the launcher with Brave running brings up macOS's prompt, which takes focus and closes the launcher once. The scripts compile; they have not run against the real apps.
  - options: done | later | drop

#### Core gaps and the presenter
done when: seen on screen: in `awake ` a row keeps its place and its highlight after picks, and Git: Checkout to… asks for a repository and then for one of its branches (owner)
- [x] ten gaps weighed: nine built, one rejected (`devdocs/log.md`)
- [x] replaceable presenter, the chooser as default and fallback
- [x] `lib/panel.js` for live panels
- [x] proof: git branches and stashes, `plugins/github.js`, `tests/fixtures/tv.js`
- [x] three fixes from the review: a picked row runs the picker's controls, a row with nothing of its own opens its actions, an unknown field is a problem
- [x] checked in the app through `hs2`: after a pick the chooser hides, shows again, and keeps the row it is given
- still open from the review, to build with the plugin that needs each: `cl.getContextKeys`, `cl.getConfiguration`, hearing each command run, a store per plugin

#### Enabling plugins
done when: seen on screen: a command you put into `shell.commands` in `settings.json` is a row in the launcher and runs (owner)
- [x] `plugins/shell.js` and `plugins/applescript.js`: commands as data, in settings and in keybindings; `lib/fill.js` fills `${key}`
- [x] `plugins/spoons.js` with `host/services/spoons.js`: every loaded Spoon's `bindings` as rows, `spoons.call` for a method by name
- [x] icons: rows and commands carry icon descriptors; the 78 shipped commands with a title name SF Symbols; codicon names are dropped (`devdocs/log.md`)
- [x] icon themes: SF Symbol names are the one vocabulary, a plugin maps them to its own icons, the setting `quickOpen.iconTheme` picks one; `plugins/codicons.js` is the first
- [x] contract frozen at the git tag `contract-3`
- to see on screen: `"quickOpen.iconTheme": "codicons"` in `settings.json`, then the palette (owner)
- checked in the app through `hs2`: `shell.run` with a list and with a text, `applescript.run`, `spoons.call`, the Spoons list, three SF Symbols
- [x] the Lua launcher's keys while open: `cmd+p` for files, `cmd+o` for the palette and `cmd+r` for Recent and `cmd+.` for Context ship
- [x] the owner's version 1 `keybindings.json` copied unchanged to `~/.config/Hammerspoon2/commandlayer/keybindings.json`, on the owner's word
- to see on screen: `cmd+p`, `cmd+o`, and your own keys `cmd+e`, `cmd+d`, `tab`, `cmd+w`, `f17`, `f19` while the launcher is open (owner)
- to see on screen: Show Icon Table opens the page in your browser, with the glyphs drawn (owner)
- [x] fifth batch merged: `keybindings`, `grep`, `selection`, `vscode`, `urlhandler`
- finished plugins are merged without asking, once checked (owner, 2026-12-28)
- sixth batch: `context`, `Open With`, `github`, `zoxide` and `browser history` merged; `ambient` merged
- seventh batch: `window providers` and `secureinput` merged; `browser sites`, `webview`, `wezterm` and `yabai` with workers
- to see on screen: with `"windows.provider": "raycast"`, Left Half moves the window you are in, Left Half through `cmd+k` moves the picked window, and Move to Next Screen and Toggle Full Screen work (owner). Rectangle, yabai and AeroSpace are not on this Mac
- to see on screen: with the cursor in a password field, Emoji & Symbols and a screen capture give an alert that names the app and press no key; the media keys work in normal use (owner)
- Q: Shall the media keys stay blocked while Secure Input is on?
  - why: they may get through Secure Input, and then blocking them stops Play/Pause for no reason, such as in a terminal with Secure Keyboard Entry on
  - options: (a) keep them blocked, with an alert; (b) press them and warn that they may not have arrived, as the Lua launcher did
  - proposed: (b)
- fault, open: New Terminal in VS Code is picked and no terminal opens (owner, twice). The menu item is enabled, the click answers true and no shell starts, so the wait added in 0.15.0 is not the cause. Look at it together with the owner, in a VS Code window without work in it
- to see on screen: a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager (owner)
- to see on screen: `history ` lists pages, the latest first, and a pick opens one; macOS may ask for access to the browser's data the first time (owner)
- [x] seen on screen: `cmd+r` opens Recent; `cmd+.` opens Context with Brave's page first (owner, 2026-12-28)
- to see on screen: New Terminal with VS Code in front, after the fix of the menu click (owner)
- to see on screen: `repos `, `prs ` and `issues ` list rows and a pick opens the browser; `cmd+k` on a repository clones it; `zoxide ` lists your folders and return opens one (owner)
- Q: Shall a folder opened from another list or with `cmd+k` also count as a visit for zoxide?
  - why: the Lua launcher counted those; here only a pick in `zoxide ` counts, as a plugin cannot see picks made elsewhere
  - options: (a) add a hook for "a row was picked" to the core; (b) leave it
  - proposed: (b) for now, and (a) together with the rerun plugin, which needs a similar record
- to see on screen: `cmd+k` on a file, Open With…: the default app is first and the pick opens the file; the same for a folder and a typed URL, once with Safari; several files selected in Finder all open (owner)
- to see on screen: `cmd+.` opens Context and does not close the launcher, as macOS also uses that key for Cancel; the page is the first row in Brave; a word selected in TextEdit is a row; with three files selected in Finder, Copy Path copies three lines (owner)
- to see on screen: Search In… on a folder shows lines while you type and opens the right one; Look Up, Search the Web and Copy act on a word selected in TextEdit; Go to File…, New Terminal, Toggle Terminal and Toggle Sidebar act on VS Code; with `urlhandler.enabled` and a harmless command listed, its URL runs it and an unlisted one is refused (owner)
- Q: Shall Open in VS Code, Open File at Line…, Clone Repository… and Open Setting… also show while another app is in front?
  - why: they are offered only while VS Code is in front, as the item said; the Lua launcher offered them everywhere
  - options: (a) everywhere; (b) only in VS Code
  - proposed: (a), they are most useful from another app
- to see on screen: `keybindings ` lists the keys, and a pick opens the file (owner)
- [x] fourth batch merged: `media`, `hammerspoon`, `maccy`, `raycast`, `ssh`
- to see on screen: Play/Pause and the track commands act on a player; Hammerspoon: Open Settings and Open Console; Maccy: Clipboard History opens, stays open and pastes into the app in front; the two Raycast rows open; an SSH host connects in the terminal and in the editor (owner)
- [x] third batch merged: `snippets`, `systemsettings`, `help`
- to see on screen: `?` lists the prefixes and a pick types one; a pane of System Settings opens; Search Snippets opens Raycast (owner)
- [x] second batch merged: `audio`, `calculator`, `processes`, `quicklinks`, `shortcuts`
- to see on screen: `2+3*4` gives `14`; `processes ` fills and moves every 2 seconds; Set Output Device… lists your devices with Current on the right one; a link in `quicklinks.links` opens; a shortcut runs (owner)
- Q: Shall `quicklinks.links` ship the six searches the Lua launcher had as defaults?
  - why: the worker shipped none, so the plugin shows nothing until you add links to `settings.json`
  - options: (a) ship the six; (b) ship none and you add your own
  - proposed: (a), they are data and you can remove them
- [x] first batch of satellites, `lazygit` and `brew`, merged; next are batches of four, started on the owner's word
- to see on screen: `cmd+k` on a project shows Open in lazygit and it opens lazygit there; `brew install wget` typed in the launcher shows one row, Brew: Install wget (owner)
- [x] `terminal.run` says "<program> is not installed" for a `cmd` list whose program the login shell does not find, and opens no window

#### Findings from the awesome-hs2 review
done when: each finding below is fixed with a test, or dropped with a reason in `devdocs/log.md`
- source: `devdocs/awesome-hs2-review.md` (80 Spoons read; nothing was run)
- [x] the Spoons bridge takes a plain function and a binding with only `released`; a promise that fails gives an alert; an action without a message is shown as words
- [x] Finder is in the app list
- [x] the launcher is placed on the screen with the focused window on each show (in the app a chooser moved to the frame it was given; with two screens: to see, owner)
- [x] `spoons.methods` in settings: rows for a Spoon's methods, with `args`, typed `${query}`, and a list method with a pick (to see with a real Spoon: owner)
- [ ] menu shortcuts through `hs.ax` (`AXMenuItemCmdChar`), which `devdocs/log.md` called not possible
- [ ] windows: recent-use order, minimised and other Spaces through `hs.windowfilter`; `focused()` checks `isStandard`; `focus()` then `raise()`
- [ ] keepawake through `hs.power.preventSleep` in place of a `caffeinate` child
- [ ] processes: CPU from the difference between two reads; check start time and name before a signal
- [ ] `system.paste` waits for released modifiers
- [ ] glyph colour from `hs.hostinfo.interfaceStyle()`; chord symbols (⌃⌥⇧⌘) in place of the raw chord
- [x] decided (owner, 2026-12-28): keep the Maccy and Raycast plugins as planned; route only the window extras (undo, stepping, saved layouts) to a Spoon
- [x] decided (owner, 2026-12-28): the GitHub topic stays; the Spoon is made ready to be found
- [x] ready to be found: `minimumHSVersion` 2.0.1, a description that names what it opens, README sections Install, Permissions, Use (prefixes and keys), Your files, Other Spoons
- [ ] a screenshot in the README (owner: the launcher has to be seen first)
- [ ] push the local commits (owner); the list reads the remote

### Plugins for workers
One item per extension of the Lua launcher that is not ported yet. A worker takes one item.

How to do an item:
- Run `npm run typecheck` first: it downloads `types/hammerspoon.d.ts`, and two tests are skipped without it.
- Read `devdocs/design.md` (the Reference section is the contract) and the reference plugin named in the item, with its test.
- Read the Lua original, `~/Git/Commandlayer.spoon/extensions/<name>.lua`, and its part of `~/Git/Commandlayer.spoon/docs/behaviour.md`. Port the behaviour, not the code: keep the alerts the Lua original shows for a wrong input (no folder, nothing selected). The Lua repository is read-only.
- Write `CommandLayer.spoon2/plugins/<name>.js` and `tests/<name>.test.js`. A plugin that needs Hammerspoon adds `CommandLayer.spoon2/host/services/<name>.js` and checks each `hs.*` call against `types/hammerspoon.d.ts`.
- Every item's `done when` also means: each new test was seen failing once on broken code, and `npm test`, `npm run lint` and `npm run typecheck` pass.
- If the contract does not fit, write a `Q!:` on the item with a proposal and stop. Do not change `core/`.
- What has to be seen on screen is reported to the coordinator, who asks the owner.

#### Plugin items for workers
done when: every plugin of the Lua launcher that is not in the daily set is a `####` item here with its own `done when`, the contract part it uses and the closest reference plugin
- [x] the extensions that are not ported: an item each below
- built by workers and merged, so without an item now: ambient, audio, brew, calculator, context, github (lists), grep, hammerspoon, help, keybindings, lazygit, maccy, media, processes, quicklinks, raycast, secureinput, selection, shortcuts, snippets, ssh, systemsettings, urlhandler, vscode, zoxide
- built since by the coordinator, so without an item now: applescript, codicons and icons (a decision), git branches and stashes, shell, spoon, spoons
- [x] parts of the daily set that were left out: "Open With" and "browser history" (merged), "window providers" (merged), items "browser sites", "browser session files and favicons", "Safari tabs"
- already ported, so without an item: appmenus, apps, browser (core), editor, files, finder (in files), git (core), keepawake, projects, system, terminal, url (in browser), windows, workbench

#### Plugin: browser sites
done when: `tests/sites.test.js` covers site commands read from `sites/*.jsonc` in the person's folder: each is offered only while the page in front matches, presses the site's keys or runs its JavaScript, and a mistake in a file is a problem naming file, site and command
- Lua: `browser.lua` (sites), `extensions/browser/sites.jsonc`
- uses: commands with `when: "url =~ /…/"`, `cl.problem`, `cl.host.keyStroke`, `cl.exec` (`osascript`), `lib/jsonc.js`, `cl.host.fs`
- reference: `plugins/browser.js`, `plugins/system.js` (keys after the launcher closed)
- note: commands are declared when the plugin loads, so the files are read at load
- gap: `init.js` watches only `settings.json` and `keybindings.json`, so a saved site file needs a reload by hand
- gap: a problem reported while a plugin loads is shown without the plugin's name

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
- uses: `cl.getCommands`, context, a picker of rows; a way to read every context key, which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first

#### Plugin: rerun
done when: `tests/rerun.test.js` covers Run Last Command Again and Run Recent Command…, each with the arguments the command had
- Lua: `rerun.lua` (105 lines)
- uses: a record of each run command with its arguments, which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first

#### Plugin: settings
done when: `tests/settings.test.js` covers a Settings picker that lists every plugin and every setting with its value now and its description, and opens `settings.json` on a pick
- Lua: `settings.lua` (160 lines)
- uses: the settings schema, which `cl` does not expose yet; `workbench.openSettings`
- reference: `plugins/workbench.js`
- note: the Lua original flips switches. `devdocs/design.md` says the launcher does not write the person's files, so this item is the read-only list. Propose the missing `cl` member in a `Q!:` first

#### Plugin: tasks
done when: `tests/tasks.test.js` covers the tasks of `tasks.json` in the person's folder (VS Code's shape) as rows run in the terminal, Open User Tasks, and a mistake in the file as a problem
- Lua: `tasks.lua` (156 lines)
- uses: `cl.host.readUserFile`, `lib/jsonc.js`, `cl.problem`, `terminal.run`
- reference: `plugins/workbench.js` (`openUserFile`), `plugins/git.js` (`inTerminal`)
- note: a plugin may not `require` from `core/`; ask in a `Q!:` how a plugin parses JSON with comments

#### Plugin: vscodebridge
done when: `tests/vscodebridge.test.js` covers the commands answered by the Command Layer extension in VS Code (Quick Open, Find in Files, Run Command…, Run Task…), off unless `vscodebridge.enabled` is set
- Lua: `vscodebridge.lua` (140 lines), `behaviour.md` "the VS Code bridge"
- uses: `configurationDefaults` (`"vscodebridge.enabled": false`), commands with `when`, `cl.exec` or `cl.host.open` with a `vscode://` URL
- reference: `plugins/editor.js`
- note: a default of `false` for `<name>.enabled` does not keep the kernel from loading a plugin; check the setting as `plugins/urlhandler.js` does

#### Plugin: webview
done when: `tests/webview.test.js` covers `webview.open` with a URL, HTML or a file shown in a window of its own, replaced by the next one and closed with escape
- Lua: `webview.lua` (162 lines)
- uses: a command run by id, a host service (check what Hammerspoon 2 has for a web view in `types/hammerspoon.d.ts`; if nothing, write a `Q!:`)
- reference: `host/services/windows.js`

#### Plugin: wezterm
done when: `tests/wezterm.test.js` covers WezTerm's panes from `wezterm cli list --format json` as rows, each focused when picked
- Lua: `wezterm.lua` (81 lines), `behaviour.md` "WezTerm panes and yabai spaces"
- uses: a `list` source with late rows, `cl.exec`
- reference: `plugins/browser.js` (tabs), `plugins/terminal.js` (where WezTerm's program is)

#### Plugin: yabai
done when: `tests/yabai.test.js` covers yabai's spaces from `yabai -m query --spaces` as rows, each focused when picked, and no rows when yabai is not installed
- Lua: `yabai.lua` (75 lines)
- uses: a `list` source with late rows, `cl.exec`
- reference: `plugins/browser.js` (tabs)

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
