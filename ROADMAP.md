# Roadmap
A keyboard launcher for Hammerspoon 2, shaped like VS Code's command palette.

## In progress
## Todo
- [ ] [Enabling plugins](#enabling-plugins)
## Review
- [ ] [Core gaps and the presenter](#core-gaps-and-the-presenter) (owner)
- [ ] [Daily set](#daily-set) (owner)
- [ ] [Plugin items for workers](#plugin-items-for-workers)
- [ ] [Repository setup](#repository-setup)
- [ ] [Kernel](#kernel)
- [ ] [Spike in the app](#spike-in-the-app)
- [ ] [Host and first launch](#host-and-first-launch) (owner)
## Ideas
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change. The view already carries the positions.
- A presenter for one picker: an optional `presenter` field on a picker, falling back to the active one. To build when a real plugin needs it.
- An in-launcher editor for settings and keybindings.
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
- [ ] check in the app that a pick that stays shows the chooser again on the same row (started through `hs2`, stopped by the owner)
- Q: Which gaps from the review go into the core before the contract is frozen?
  - why: three change what existing fields do, so workers would build on the old behaviour: a picked row cannot run the picker's controls (switch picker, hide, back); a picked row with no command and no picker does nothing; a field the kernel does not know is ignored without a problem. About 20 lines together. The additive ones (`cl.getContextKeys`, `cl.getConfiguration`, hearing each command run, a store per plugin) can wait for the plugin that needs them. Details in `devdocs/log.md`, "Review of the contract".
  - options: the three now, the additive ones later | all now | none
  - proposed: the three now, the additive ones later; also move `core/jsonc.js` to `lib/`

#### Enabling plugins
done when: `tests/` cover the bridge that offers every loaded Spoon's `bindings` as commands, `applescript.run` and `shell.run` with commands given as data in settings, and a decision on icons is in `devdocs/log.md`
- built by the coordinator before any satellite starts; the kernel stays free of all of them
- these replace the worker items "Plugin: spoons", "Plugin: spoon", "Plugin: applescript", "Plugin: shell" and "Plugin: codicons and icons"
- after it: freeze the contract and mark the commit, try one or two satellites, then small batches; the owner sees the list and the batch size first

### Plugins for workers
One item per extension of the Lua launcher that is not ported yet. A worker takes one item.

How to do an item:
- Read `devdocs/design.md` (the Reference section is the contract) and the reference plugin named in the item, with its test.
- Read the Lua original, `~/Git/Commandlayer.spoon/extensions/<name>.lua`, and its part of `~/Git/Commandlayer.spoon/docs/behaviour.md`. Port the behaviour, not the code. The Lua repository is read-only.
- Write `CommandLayer.spoon2/plugins/<name>.js` and `tests/<name>.test.js`. A plugin that needs Hammerspoon adds `CommandLayer.spoon2/host/services/<name>.js` and checks each `hs.*` call against `types/hammerspoon.d.ts`.
- Every item's `done when` also means: each new test was seen failing once on broken code, and `npm test`, `npm run lint` and `npm run typecheck` pass.
- If the contract does not fit, write a `Q!:` on the item with a proposal and stop. Do not change `core/`.
- What has to be seen on screen is reported to the coordinator, who asks the owner.

#### Plugin items for workers
done when: every plugin of the Lua launcher that is not in the daily set is a `####` item here with its own `done when`, the contract part it uses and the closest reference plugin
- [x] the 40 extensions that are not ported: an item each below (`codicons` and `icons` share one)
- [x] parts of the daily set that were left out: items "Open With", "browser history", "browser sites", "browser session files and favicons", "Safari tabs", "window providers"
- already ported, so without an item: appmenus, apps, browser (core), editor, files, finder (in files), git (core), keepawake, projects, system, terminal, url (in browser), windows, workbench

#### Plugin: Open With
done when: `tests/system.test.js` covers `system.openWith`: the apps that open a picked file, folder or URL are listed with the default first, and the pick opens it in that app
- Lua: `system.lua` (`HANDLERS_SCRIPT`, `parseHandlers`, `openWithTarget`)
- uses: a command with two arguments, `cl.exec` (`osascript -l JavaScript`), a list kept for 300 seconds
- reference: `plugins/system.js`, `plugins/git.js` (`git.branches`: rows that read `given`)

#### Plugin: browser history
done when: `tests/browser.test.js` covers a `history ` picker whose rows come from a copy of Chromium's `History` file, read with `sqlite3` only when the file was written since
- Lua: `browser.lua` (history), `behaviour.md` "Browser"
- uses: a `list` source with kept rows, `cl.exec` (`cp`, `sqlite3`), `cl.host.fs.modified`
- reference: `plugins/browser.js` (bookmarks)

#### Plugin: browser sites
done when: `tests/browser.test.js` covers site commands read from `sites/*.jsonc` in the person's folder: each is offered only while the page in front matches, presses the site's keys or runs its JavaScript, and a mistake in a file is a problem naming file, site and command
- Lua: `browser.lua` (sites), `extensions/browser/sites.jsonc`
- uses: commands with `when: "url =~ /…/"`, `cl.problem`, `cl.host.keyStroke`, `cl.exec` (`osascript`), `core/jsonc.js` through a host read
- reference: `plugins/browser.js`, `plugins/system.js` (keys after the launcher closed)
- note: commands are declared when the plugin loads, so the files are read at load; say so if that does not fit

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

#### Plugin: window providers
done when: `tests/windows.test.js` covers a setting `windows.provider` that sends the layout commands to Rectangle's URL scheme, `yabai -m window`, `aerospace` or Raycast's deeplinks in place of Hammerspoon's own moves, and a problem when the provider is not installed
- Lua: `windows.lua` (`M.providers`)
- uses: settings with `enum`, `cl.exec`, `cl.host.open`, `cl.problem`
- reference: `plugins/windows.js`, `plugins/terminal.js` (one of several tools, never another in its place)

#### Plugin: ambient
done when: `tests/ambient.test.js` covers the context keys `clipboard`, `hostName` and `online`, each computed only when a `when` or a source reads it
- Lua: `ambient.lua` (123 lines). `frontmostApp` is already in `plugins/apps.js`
- uses: `context` getters, a host service for the host name and the network state
- reference: `plugins/apps.js` (context keys), `host/services/applications.js`

#### Plugin: applescript
done when: `tests/applescript.test.js` covers `applescript.run` with `{ script }`: run by `osascript` in its own process, `${key}` filled from the context as an escaped AppleScript string, and one alert when it fails or macOS refuses control
- Lua: `applescript.lua` (58 lines)
- uses: a command run by id, `cl.exec`
- reference: `plugins/terminal.js` (`appleScriptString`, the refusal alert)

#### Plugin: audio
done when: `tests/audio.test.js` covers Set Output Device…, Set Input Device… (each asks from the devices, the current one marked) and Toggle Microphone Mute
- Lua: `audio.lua` (124 lines)
- uses: commands with `options`, a host service over `hs.audiodevice`
- reference: `plugins/windows.js` with `host/services/windows.js`; `lib/panel.js` if a panel reads better

#### Plugin: brew
done when: `tests/brew.test.js` covers Install (a text command with the prefix `brew install `), Search, Info, Update, Upgrade, Outdated, Cleanup and Doctor, each run in the terminal
- Lua: `brew.lua` (54 lines)
- uses: text commands with `prefix`, `terminal.run`
- reference: `plugins/git.js` (`inTerminal`), `plugins/browser.js` (`browser.searchWeb`)

#### Plugin: calculator
done when: `tests/calculator.test.js` covers typed arithmetic answered by `bc` as one late row in the root picker (`2+3*4` gives `14`), nothing for text that is not arithmetic, and Copy on the row
- Lua: `calculator.lua` (137 lines)
- uses: a `search` source that returns a promise and honours `signal`, a command on the row's kind
- reference: `plugins/files.js` (`files.search`), `plugins/browser.js` (`browser.typedUrl`)

#### Plugin: codicons and icons
done when: a `decision` entry in `devdocs/log.md` says how VS Code's `$(icon)` names map to SF Symbols for `icon: { symbol }`, or that they are dropped
- Lua: `codicons.lua` (85 lines), `icons.lua` (49 lines)
- uses: the row field `icon`; `host/presenter.js` draws it
- reference: `host/presenter.js`
- note: v2 rows carry icon descriptors and the chooser draws SF Symbols, so the codicon font may not be needed

#### Plugin: context
done when: `tests/context.test.js` covers a picker on its own global key that lists what the world points at now (Finder's selection, the page in front, the selected text, the window in front), each row opening its actions
- Lua: `context.lua` (99 lines), `behaviour.md` "Context from the world"
- uses: a picker, a `list` source that reads context keys (`uses`), rows with `picker`, a keybinding with `global: true`
- reference: `plugins/files.js` (`finderSelection`), `plugins/browser.js` (`activeTab`), `plugins/windows.js` (`focusedWindow`)

#### Plugin: developer
done when: `tests/developer.test.js` covers Show Logs, Set Log Level…, Inspect Context Keys (the keys and their values now, as rows) and Show Performance
- Lua: `developer.lua` (150 lines)
- uses: `cl.getCommands`, context, a picker of rows; a way to read every context key, which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first

#### Plugin: github
done when: `tests/github.test.js` covers, beside the two commands `plugins/github.js` has, your repositories, pull requests and issues through `gh` as rows behind prefixes, each opening in the browser, and Clone Repository on a row whose URL is a GitHub repository
- Lua: `github.lua` (175 lines), `git.lua` (`git.cloneRepository`, `githubRepository`)
- uses: `list` sources with kept rows, `cl.exec` (`gh … --json`), an item context key, a command on `url` items
- reference: `plugins/git.js` (`git.repositories`, `git.clone`), `plugins/apps.js` (a kept list read again behind an open)

#### Plugin: grep
done when: `tests/grep.test.js` covers Search In…: a folder or file is picked, then typed text is searched with `rg` as late rows `file:line`, and a pick opens the editor at that line
- Lua: `grep.lua` (262 lines)
- uses: a `search` source with `signal`, `editor.open` with `line`
- reference: `plugins/files.js` (`files.search`)
- note: the search reads the folder picked before from `given`, the fourth parameter of `rows`

#### Plugin: hammerspoon
done when: `tests/hammerspoon.test.js` covers Reload, Open Console, Open Settings and Open Config Folder for Hammerspoon 2
- Lua: `hammerspoon.lua` (46 lines)
- uses: commands, a host service over `hs.reload` and the console
- reference: `plugins/system.js`, `plugins/workbench.js`

#### Plugin: help
done when: `tests/help.test.js` covers the `?` picker: one row for each picker with a prefix, showing the prefix, and a pick switches to that picker
- Lua: `help.lua` (47 lines)
- uses: `cl.getPickers`, a picker with prefix `?`, rows that run `quickOpen` with `{ query }`
- reference: `plugins/workbench.js` (the `commands` picker and its keybinding)

#### Plugin: keybindings
done when: `tests/keybindings.test.js` covers a Keyboard Shortcuts picker that lists every keybinding in effect with its command's title, and opens `keybindings.json` on a pick
- Lua: `keybindings.lua` (285 lines)
- uses: `cl.getKeybindings`, `cl.getCommands`, `workbench.openKeybindings`
- reference: `plugins/workbench.js`
- note: the Lua original changes and removes bindings. `devdocs/design.md` says the launcher does not write the person's files ("Not in v2"), so this item is the read-only list

#### Plugin: lazygit
done when: `tests/lazygit.test.js` covers Open in lazygit on a folder or project: `terminal.run` with `keepOpen: false`
- Lua: `lazygit.lua` (39 lines)
- uses: a command on `folder` and `project` items, `terminal.run`
- reference: `plugins/git.js` (`inTerminal`)

#### Plugin: maccy
done when: `tests/maccy.test.js` covers Clipboard History: Maccy's own window opened, and a problem said when Maccy is not installed
- Lua: `maccy.lua` (119 lines)
- uses: a command, `cl.host.open` or `cl.host.keyStroke`
- reference: `plugins/system.js`

#### Plugin: media
done when: `tests/media.test.js` covers Play/Pause, Next and Previous, sent as the media keys
- Lua: `media.lua` (45 lines)
- uses: commands, a host service for system keys (check `hs.eventtap` in `types/hammerspoon.d.ts`)
- reference: `plugins/system.js`, `host/services/system.js`

#### Plugin: processes
done when: `tests/processes.test.js` covers a `processes ` picker fed by `ps`, busiest first, that reads again every few seconds while it is open, with Quit and Force Quit (asked first) on a row
- Lua: `processes.lua` (107 lines), `behaviour.md` "Processes, a live picker"
- uses: a `list` source with `cl.invalidate` on a timer (`cl.host.after`), `confirm`, `cl.isOpen`
- reference: `plugins/appmenus.js` (late rows, timers), `plugins/apps.js` (`apps.quit`)

#### Plugin: quicklinks
done when: `tests/quicklinks.test.js` covers links named in the setting `quicklinks.links`: one without `${query}` is a row that opens, one with it is a text command, and Copy URL on a row
- Lua: `quicklinks.lua` (101 lines), `behaviour.md` "Commands that take text"
- uses: a `list` source, text commands, `browser.open`
- reference: `plugins/browser.js` (`browser.searchWeb`)
- note: commands are declared when the plugin loads, but settings are read when used. Say so in a `Q!:` if a link with `${query}` cannot be a command of its own

#### Plugin: raycast
done when: `tests/raycast.test.js` covers `raycast.open` with a deeplink, and the deeplinks of the setting as rows
- Lua: `raycast.lua` (147 lines)
- uses: a command run by id, a `list` source, `cl.host.open`
- reference: `plugins/system.js`

#### Plugin: rerun
done when: `tests/rerun.test.js` covers Run Last Command Again and Run Recent Command…, each with the arguments the command had
- Lua: `rerun.lua` (105 lines)
- uses: a record of each run command with its arguments, which `cl` does not have yet
- reference: `plugins/workbench.js`
- note: propose the missing `cl` member in a `Q!:` first

#### Plugin: secureinput
done when: `tests/secureinput.test.js` covers a context key `secureInput`, and a warning in place of the key press when a command of `plugins/system.js` would press keys while Secure Input is on
- Lua: `secureinput.lua` (93 lines)
- uses: a context key, a host service (check how Hammerspoon 2 reads Secure Input), a change in `plugins/system.js` (`press`)
- reference: `plugins/system.js`

#### Plugin: selection
done when: `tests/selection.test.js` covers the selected text of the app in front as the context key `selectedText` (an item of kind `text`), with Look Up, Search the Web and Copy on it
- Lua: `selection.lua` (149 lines)
- uses: a context getter, a host service over `hs.ax`, commands with `current` and `preferCurrent`
- reference: `plugins/files.js` (`finderSelection`), `plugins/browser.js` (`browser.searchWeb`)

#### Plugin: settings
done when: `tests/settings.test.js` covers a Settings picker that lists every plugin and every setting with its value now and its description, and opens `settings.json` on a pick
- Lua: `settings.lua` (160 lines)
- uses: the settings schema, which `cl` does not expose yet; `workbench.openSettings`
- reference: `plugins/workbench.js`
- note: the Lua original flips switches. `devdocs/design.md` says the launcher does not write the person's files, so this item is the read-only list. Propose the missing `cl` member in a `Q!:` first

#### Plugin: shell
done when: `tests/shell.test.js` covers `shell.run` with `{ cmd }`: a list runs as it is with no shell, a text runs through `zsh -lc`, `${key}` values are quoted, and the last line printed is one alert
- Lua: `shell.lua` (69 lines)
- uses: a command run by id, `cl.exec`
- reference: `plugins/terminal.js` (`quote`, `commandLine`), `plugins/git.js` (`inTask`)

#### Plugin: shortcuts
done when: `tests/shortcuts.test.js` covers the Shortcuts app's shortcuts as rows from `shortcuts list`, kept and read again behind an open, each run with `shortcuts run`
- Lua: `shortcuts.lua` (77 lines)
- uses: a `list` source with kept rows, `cl.exec` (or `hs.shortcuts`, see `types/hammerspoon.d.ts`)
- reference: `plugins/apps.js`

#### Plugin: snippets
done when: `tests/snippets.test.js` covers Search Snippets, which opens Raycast's snippet search
- Lua: `snippets.lua` (72 lines)
- uses: a command, `cl.host.open` with a deeplink
- reference: `plugins/system.js`

#### Plugin: spoon
done when: `tests/spoon.test.js` covers `spoon.call` with `{ spoon, method, args, fallback }`: the method of a loaded Spoon is called, and the fallback URL opens when the Spoon is not loaded
- Lua: `spoon.lua` (40 lines)
- uses: a command run by id, a host service over `hs.spoons`
- reference: `plugins/system.js`

#### Plugin: spoons
done when: `tests/spoons.test.js` covers every action in the `bindings` of every loaded Spoon offered as a row that runs it
- Lua: `spoons.lua` (103 lines), `behaviour.md` "Spoons and hotkeys", `devdocs/design.md` "Other Spoons"
- uses: a `list` source, a host service that lists `Object.keys(hs.spoons)` and each `bindings` (measured in the spike, `devdocs/log.md`)
- reference: `plugins/appmenus.js` with `host/services/menus.js`

#### Plugin: ssh
done when: `tests/ssh.test.js` covers the hosts of `~/.ssh/config` (with `Include`) as rows; Connect runs `ssh` in the terminal and Connect in Editor opens a remote window
- Lua: `ssh.lua` (188 lines)
- uses: a `list` source over `cl.host.fs.read`, `terminal.run`, `editor.open` with `remote`
- reference: `plugins/projects.js` (a file read again only when written, remote projects)

#### Plugin: systemsettings
done when: `tests/systemsettings.test.js` covers the panes of System Settings as rows that open with `x-apple.systempreferences:` URLs, and Copy URL on a row
- Lua: `systemsettings.lua` (131 lines)
- uses: a `list` source, `cl.host.open`, a command on the row's kind
- reference: `plugins/browser.js` (bookmarks)

#### Plugin: tasks
done when: `tests/tasks.test.js` covers the tasks of `tasks.json` in the person's folder (VS Code's shape) as rows run in the terminal, Open User Tasks, and a mistake in the file as a problem
- Lua: `tasks.lua` (156 lines)
- uses: `cl.host.readUserFile`, `core/jsonc.js`, `cl.problem`, `terminal.run`
- reference: `plugins/workbench.js` (`openUserFile`), `plugins/git.js` (`inTerminal`)
- note: a plugin may not `require` from `core/`; ask in a `Q!:` how a plugin parses JSON with comments

#### Plugin: urlhandler
done when: `tests/urlhandler.test.js` covers a `hammerspoon2://` URL (check the scheme in `hs.urlevent`) with `command` and `args` running that command, and a problem for a URL that names no command
- Lua: `urlhandler.lua` (73 lines)
- uses: `cl.executeCommand`, a host service over `hs.urlevent`, `dispose`
- reference: `plugins/keepawake.js` (`dispose`)

#### Plugin: vscode
done when: `tests/vscode.test.js` covers VS Code driven from outside with nothing installed in it: Go to File…, New Terminal, Toggle Sidebar and the other commands of the Lua original, offered while VS Code is in front
- Lua: `vscode.lua` (449 lines). Its recent projects are already in `plugins/projects.js`
- uses: commands with `when: "frontmostAppID == 'com.microsoft.VSCode'"`, `cl.exec` (the `code` CLI), `appmenus.select` or `cl.host.keyStroke`
- reference: `plugins/editor.js`, `plugins/appmenus.js`

#### Plugin: vscodebridge
done when: `tests/vscodebridge.test.js` covers the commands answered by the Command Layer extension in VS Code (Quick Open, Find in Files, Run Command…, Run Task…), off unless `vscodebridge.enabled` is set
- Lua: `vscodebridge.lua` (140 lines), `behaviour.md` "the VS Code bridge"
- uses: `configurationDefaults` (`"vscodebridge.enabled": false`), commands with `when`, `cl.exec` or `cl.host.open` with a `vscode://` URL
- reference: `plugins/editor.js`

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

#### Plugin: zoxide
done when: `tests/zoxide.test.js` covers zoxide's folders as rows of kind `folder` behind a prefix, in zoxide's order, with the files commands offered on them, and a pick counted with `zoxide add`
- Lua: `zoxide.lua` (216 lines). `plugins/projects.js` already lists zoxide's git folders
- uses: a `list` source with kept rows, `cl.exec`; move the read out of `plugins/projects.js` or share it
- reference: `plugins/projects.js`, `plugins/files.js`
