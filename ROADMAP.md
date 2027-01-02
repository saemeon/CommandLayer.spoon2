# Roadmap
A keyboard launcher for Hammerspoon 2, inspired by VS Code's command palette. First release: v0.31.0 (2026-12-28).

## In progress
- [ ] [Settings window](#settings-window)
## Todo
- [ ] [README and documentation after the recent changes](#readme-and-documentation-after-the-recent-changes)
- [ ] [Questions in own actions and lists](#questions-in-own-actions-and-lists)
- [ ] [One page for each plugin](#one-page-for-each-plugin)
- [ ] [Commands in the right plugin](#commands-in-the-right-plugin)
- [ ] [Names and spelling](#names-and-spelling)
- [ ] [Tasks and snippets in VS Code's shape](#tasks-and-snippets-in-vs-codes-shape)
- [ ] [WiiM through its Spoon](#wiim-through-its-spoon)
- [ ] [The media stack through its Spoon](#the-media-stack-through-its-spoon)
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Switch over from Hammerspoon 1](#switch-over-from-hammerspoon-1) (owner)
## Review
- [ ] [See it on screen](#see-it-on-screen) (owner)
## Ideas
- **Plugins that could come next.** The owner picks. What is built is in `docs/reference.md`. Spoons are planned in the [roadmap of Spoons2](https://github.com/saemeon/Spoons2/blob/main/ROADMAP.md).
  - Small: add the selected text to what is copied.
  - Small to medium: Jira, with a token.
- **Changes to the core or to the way of working.** No plugins: each changes how every list, command or key behaves. So each needs a design that the owner agrees to, and is built alone.
  - The first five are built ([devdocs/core-extensions.md](devdocs/core-extensions.md)): a command's result for the next one, sending the typed text, a modifier as a key, selecting several rows, and a grid.
  - Medium: widgets with live content, such as the next event: a Spoon that answers on this Mac only, for a widget app and for scripts.
- **Decided against** (`devdocs/log.md`): Dia, a chat window, a speed test, a tool for regular expressions, suggested keybindings.
- Voice, what is left to try (`devdocs/voice.md`): a list of what was heard and what was picked, to work from real mistakes; Whisper in place of Apple's recogniser; Siri, "maybe for later" (owner): a shortcut that passes a sentence on, by a way without `hs2`, or Siri AI once it is out of its preview.
- A history of dictations, as text only, with a limit and a way to clear it.
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change. The view already carries the positions.
- Beside a row: tags. Presenter work; the preview is built (`quickOpen.preview`). A web page as presenter opened in about twice the time (`devdocs/log.md`).
- A presenter on `hs_menu-gt` (dmgerman/hammer2spoons): a grid of tiles with a letter under each, and the same menu on a Stream Deck through `hs_streamdeckMenus-gt`. It has no typed search, so it fits views only; a picker can name its presenter now. `hs_interactive-gt` is a command registry: its `commands()` as rows, run with `callInteractively`, fits a `{ list, pick }` entry of `spoons.methods`. Read from their code and readme, not run (`devdocs/log.md`).
- More under `cmd+k` for a command, as Raycast has (owner, 2026-12-29, by voice): Reset Ranking. The others are built.
- From Raycast's settings pages (screenshots of the owner, 2026-12-29, "for completeness", to be discussed): suggested keybindings.
- From Raycast's built-in extensions, left out: contacts (no `hs.*` call), Focus, notes, typing practice, widgets, AI, MCP.
- Icon themes beyond codicons: each is a table in a plugin like `plugins/codicons.js`. The four window corners have no codicon and keep their SF Symbol.
- Tests for `host/` and `init.js` with `hs2-mock` (github.com/hugoh/hs2-mock, MIT, one author), as a devDependency with a pinned version. Its chooser mock lacks `refreshChoices`, `selectedRow`, `query` and more that `host/presenter.js` uses, so it fits the small services only.
- A sign that a command is still running (AppLauncher.spoon2 shows a menu bar dot after 0.2 s). The launcher no longer waits for a slow command that stays, so no time limit is needed; only the sign is open.
- Focusing a running app with `app.activate(true)` and using `launchOrFocus` only when it is not running or has no window, as AppLauncher.spoon2 does. Compare the two in the app before changing `host/services/applications.js`.
- Right-click on a row shows its actions (`chooser.contextMenu`, `onContextMenuSelect`).
- The path of the open document in `context ` (`AXDocument` of the focused window), as CopyPath does.
- Selected text through a copy when Accessibility gives none, with the clipboard put back after, as ReadAloud does.
- Rows for VPN connections (`scutil --nc`) and for menu bar extras (`AXExtrasMenuBar`; an app that does not answer costs 1.5 s).
- The connection type (USB, Bluetooth) beside each audio device.
- A context key for "in a meeting", as WatchForMeeting has.
- A console script for the on-screen checks, like AppLauncher.spoon2's `smoke.js`: it sets up each check and says what should be seen.
- `cl.lib(name)` for a private plugin, which now has to name `lib/` by the repository's full path, so it loads only where that path is the same. Panel items with `icon`, `confirm`, `after` and `palette`. Both came up with the private media control plugin.
- A view for the private media control plugin: plain commands in a key panel, with the owner's choice of keys.
- Key panels: `shift` and a letter as a second key, such as `shift+s` for what is rarer or cannot be undone (MenuHammer); a key such as `/` that opens the same rows in the list, to search them (vscode-which-key).
- "Clone Repository…" also on a page inside a GitHub repository, such as an issue. Now it is offered on the repository's main page only.
- Command line tools, noted and not started (owner, 2026-12-29): pandoc (convert a file), m1ddc (an external screen). Asked and not wanted now: `networkQuality`, and the confetti tool of gradigit beside Raycast's.
- A chat window of our own: not wanted (owner, 2026-12-29: "should we just dispatch? … more in our spirit"). Questions open in Claude's app or in Claude Code.
- Voice, the steps of `devdocs/design.md`, "From a text to what runs": a better input, such as cleaning the text while it is spoken, or Siri AI in place of Apple's recogniser; a matcher that suggests several commands for one sentence, such as "turn the TV off and my light on", as one row with `runCommands` (owner: "an idea for later").
- A command id for each link and shell command of the person, so that keys, voice and `requires` treat them like any command; `kernel.js` in several files.
- What a command requires (an experiment since 0.100.0, `devdocs/log.md`), the next steps once the owner has used it: whether another plugin is on, as `config.<plugin>.enabled`; `<command>.requires` in the settings window, and a completion of the ids in an editor; escape while a command waits; how to switch a state off; other comparisons than "is equal to", such as a volume of at least 20 (owner: equal is "okay for now"); the home server's NAS and containers.
- Radarr and Sonarr, more than opening their search (owner, 2026-12-29: only the search first). With each app's API key, kept in the macOS Keychain and not in `settings.json`: show whether a title is there already, add it with a quality profile and a folder, after a question; what is downloading as rows
- Plugins, noted only, the owner decides when they start: calendar (next events, join a meeting, add a reminder; `hs.eventkit`).

- From Hammerspoon's whole API (read 2026-12-30, version 2.0.1), noted and not started:
  - Share… on a file, a link or selected text: `hs.sharing.servicesFor`, AirDrop, Mail and Messages as rows.
  - A notification when a long command ends, with a button that shows the output (`hs.notify`).
  - Sites and plugins with a secret: `hs.keychain`; the context key "in a meeting": `hs.camera`.

## Topics

### Core
The contract is `devdocs/design.md`, frozen at the git tag `contract-3`; since then only the optional row field `first`, the hook `picked` and the reading members of `cl` (settings, context keys, timings, log level) were added. Finished work is in `devdocs/log.md`.

#### Settings window
done when: a list's prefix, sources, first rows and order are changed in the window, `settings.json` keeps its comments, and the owner has seen it on screen (owner)
Decided with the owner (`devdocs/log.md`, 2026-12-29).
- [x] a menu bar menu that opens the launcher and the files (2026-12-29)
- [x] one value written into the text of a file: comments and layout stay, a file with a mistake is not touched (2026-12-29)
- [x] the pages Lists, Plugins and General, after Raycast's layout (2026-12-29)
- [ ] on screen: it opens in front and takes typing; a list changed, a key recorded, a plugin switched off and on
- [x] a form for the look (2026-12-29)
- [x] the look shown at once, as a sketch beside the settings (2026-12-29)
- [x] the settings as VS Code shows them: search, groups, name, description and control (2026-12-29)
- [x] names and descriptions come from the settings' keys and declarations, no labels of the window's own (2026-12-29)
- Q: What does "follow desktop" do as a setting?
  - why: neither launcher has a setting or a text of that name. The launcher opens on the screen with the focused window
  - options: the screen to open on (focused window, mouse, main screen) | the settings window moves to the Space you are on | light and dark after macOS
  - proposed: the screen to open on
- [x] a key for the highlighted row, set from the launcher: Set Keybinding… (2026-12-29)
- [x] a list leaves out a source that a plugin puts into it: `without` (2026-12-29)

#### One page for each plugin
done when: each plugin that a person uses has a generated page, and `docs/using.md` and `docs/configuration.md` hold nothing that belongs to one plugin
What belongs to a plugin goes to the plugin, what is general stays general (owner, 2027-01-02).
The page follows Raycast's store (owner, 2027-01-02: "maybe we should go a similar route"):
  - head: icon, name, one sentence. Then the pictures, the longer text with its setup, the settings as a table (setting, needed, value), the commands each with a sentence, what it needs and its permissions, and what leaves the Mac
  - at the side: categories, requirements, the source file, report a bug, plugins of the same category
  - the index: a card for each plugin, by category, with a search
  - author, version and how to get it: a shipped plugin has those of the launcher, a Spoon those of its `spoon.json` and its `hs.spoons.use` line, a file by someone else the optional fields `author` and `version`
  - "Before you start": each requirement with its install line to copy
  - not taken: installs, which nothing counts, and a version history for each shipped plugin
- [ ] new fields: a longer text, examples, permissions, categories, and a `description` for a command
- [ ] the generator writes an index and the pages; the settings window groups by category
- [ ] pages for Spoons too, also for one without a plugin, such as ScreenEffects: from `spoon.json` and its `bindings`. A list in the repository names them, beginning with Spoons2; a Spoon by strangers only when the owner adds it, as building the pages runs its code
- [ ] pictures, as in sphinx-gallery: an example has steps (`type`, `press`), and the host of the tests plays them with made-up data, so each is a test too. They are drawn as SVG when the site is built, and none is stored
  - tried on 2027-01-02 (`devdocs/log.md`): RichChooser's own layers, run in Node, give the same picture as on the Mac
  - [ ] the writer in Spoons2, beside the drawing that RichChooser and KeyPanel share: shapes to SVG, a table of letter widths, light and dark in one file, steps one after the other
  - [ ] icons: the codicons; the few SF Symbols with a poor or no match, such as `power`, and the icons of apps
  - [ ] first Calculator, Git and Emoji, for the owner to look at
- [ ] the texts about one plugin move out of the two guides
- [ ] `devdocs/design.md` split: the contract to `docs/plugin-reference.md`, the table of plugins into the pages; layout, boundaries and reasons stay. `docs/plugins.md` becomes `docs/writing-plugins.md`
- [ ] the README has a few highlights and a link to the index; "It should do what other launchers do, and more" stays

#### Commands in the right plugin
done when: the commands below are where the decision says, each with a test, and the documentation names the new ids
- [ ] a generic plugin AI: `ai.prompts`, `ai.service`, Ask and Ask about Selected Text…; Claude, ChatGPT, Gemini and Perplexity keep their own Ask and say how a question reaches them
- [ ] a plugin Screenshots: taking them (now in System), listing and pasting them (now in Files)
- [ ] Raycast's snippet search is a link in `raycast.commands`, and the plugin Snippets no longer names Raycast
- [ ] "VS Code: Clone Repository…" is off at first, with a setting that turns it on; Git's Clone… stays

#### Names and spelling
done when: titles, setting names and ids are American as in VS Code, a test keeps it so, and the rule is in `CLAUDE.md`
- [ ] Colors, Maximize, Minimize, Center, Summarize in titles; descriptions and documentation stay British
- [ ] shown names: Say is Read Aloud, Apple's Language Model is Do What I Say, TextCapture is Text from Screen, Spaces is Desktops. The ids stay

#### Tasks and snippets in VS Code's shape
done when: the owner has agreed to a design in `devdocs/tasks-and-snippets.md`, and it is built with tests
Owner: "we really want to evolve this and pin it down. so we are powerful", "we have kind of everything configurable that vscode allows". Worked on in a session of its own.
- [ ] the design: what of VS Code's `tasks.json` and snippet files is taken, and what is not
- [ ] tasks: `env` (ignored without a word now), `npm`, questions in the person's own tasks, `dependsOn`, and a type for Command Layer commands in the person's own file only
- [ ] titles by source: Run My Task…, Run Project Task…, VS Code: Show Task Menu…; and "VS Code: Run Project Task…", once it is known which window gets the task
- [ ] snippets: whether the launcher gets an engine of its own, with VS Code's syntax, beside the Spoon Snippets
- [ ] one reader for JSON with comments, for all files in VS Code's form

#### WiiM through its Spoon
done when: the WiiM Spoon brings the plugin in `commandLayer`, `plugins/wiim.js` is gone, and the keys and settings of `wiim` still work
- [x] a loaded Spoon brings a plugin (0.112.0)
- [x] a panel is described in a field, so a Spoon needs no file of ours (0.114.0)
- [x] the plugin is in the Spoon, on its branch: WiiM 0.3.0 (2026-12-31)
- [x] the branch is merged in Spoons2 (2026-12-31)
- [ ] tried with the real speaker
- [x] `plugins/wiim.js` and its tests are removed here (0.115.0)

#### The media stack through its Spoon
done when: one Spoon in Spoons2 works with Plex, qBittorrent, Radarr and Sonarr, alone and in the launcher through `commandLayer`, and the four plugins are gone here
- [x] a Spoon can bring several plugins (0.117.0)
- [x] the Spoon is built in Spoons2 and merged (MediaStack 0.1.0, 2026-12-31)
- [ ] with the real servers: the token of Plex is entered again, and `plex.watch` works with `plex.address` as it is (owner)
- [x] `plugins/plex.js`, `qbittorrent.js`, `radarr.js`, `sonarr.js` and what only they use are removed here (0.118.0)

#### README and documentation after the recent changes
done when: the README and the documentation describe the launcher as it is now, and the owner has read them (owner)
- [x] the settings window: what it changes, how it is opened, a picture; how a plugin declares its settings
- [x] the changes since the last release, read from `devdocs/log.md` and the commits: among them Spaces, your own actions with the right-click entry, questions in commands and links, project tasks, the learning order, `runCommands`, `when` in lists, Set Keybinding…
- [x] the examples in the README's Configuration still fit the settings
- [x] once the five extensions of the core are in `main`: review the README and every page in `docs/` again, for correctness against the code, clarity and structure (owner, 2027-01-01)
- [ ] the owner has read the short README and the pages in `docs/` (owner)

#### Questions in own actions and lists
done when: `${input:…}` and `${pick:…}` ask in `actions.own` and in `shell.lists`, or a problem says that they cannot, each with a test
- now an own action says "Could not run actions.run: no answer", and a list says "The command printed nothing"; the documentation says that questions do not work there

#### New Terminal in VS Code does nothing
done when: New Terminal, picked with VS Code in front, opens a terminal (owner)
- the menu item is enabled and the click answers true, but no shell starts. The wait added in 0.15.0 is not the cause (`devdocs/log.md`)
- [ ] look at it together with the owner, in a VS Code window without work in it
- [ ] then Go to File…, Toggle Terminal and Toggle Sidebar

#### Switch over from Hammerspoon 1
done when: Hammerspoon 1 is off for some days and nothing is missed (owner)
Its scripts are ported to private files beside the launcher's, kept in the dotfiles, and on since 2026-12-28 on this Mac. Two
apps must not hold the same keys, so the ported parts go off before Hammerspoon 1 runs again.
- [x] in the apps' settings: Hammerspoon 1 does not start at login, Hammerspoon 2 does (this Mac)
- [ ] the keyboard layer: symbols with option, function keys with hyper, window mode, F3 for the display, control twice
- [ ] `media ` shows the right states of the speaker, the TV and the server; then one harmless action of each
- [ ] the volume keys, held too; the remote's keys, in the launcher, in YouTube and on another web page
- [ ] the menu bar: keep awake with the lid closed, Volume Keys, Reload
- [ ] on the Mac with the home server: the look for updates, an update, a restart and Plex at login, each once for real
- [ ] the volume display over a full-screen app; it may need Hammerspoon 2 set to "Menu bar only" in its settings
- [ ] switch the other Mac over too; its Hammerspoon 1 uses the same dotfiles. The media control names the launcher's folder by this Mac's full path
- [ ] when the launcher is finished: `hs2` off, by taking `hs.ipc.start()` out of the `init.js`
- [ ] afterwards, on every Mac: the old scripts out of the dotfiles, and the app removed

#### See it on screen
done when: seen on screen: each line below is ticked, or its fault is an item of its own (owner)

From outside (`docs/events.md`):
- [ ] the script with "Which branch" shows the list and prints the choice
- [ ] lists without a prefix: `tabs`, `files` and `projects` and return open the list from the first list; `?` shows all lists; `cmd+p` opens Files with an empty field; `color pick` finds ColorPicker's action
- [ ] "Create Apple Shortcut" on a command opens Shortcuts, and after Add the shortcut runs the command
- [ ] a shortcut in the widget of Shortcuts on the desktop runs a command with a click

After the review of all plugins:
- [ ] `sin(1)` and `ln(10)` give a result, and a picked date or unit is copied
- [ ] Sync and Publish Branch ask first; Merge with a branch that is only on GitHub works
- [ ] Copy with more than 1,000 selected characters copies all of it
- [ ] the page of a plugin in the settings window reads well with its new text

Files, projects and git:
- [ ] **Icons** and **Screenshots** with RichChooser 0.24: the list turns into a grid while you type the prefix and no letter is lost, deleting the prefix brings the list back, the screenshots have their small pictures, and `cmd+k` opens a list over the grid
- [ ] a list of apps with `presenter: "grid"`: the icons of the apps are sharp; the tiles of KeyPanel have their icons as before
- [ ] **Files**, then `tab` on three rows: each gets a ✓ and the next row is highlighted, `cmd+k` and Copy copies all three, and `tab` does not leave the field, in RichChooser and in the built-in list
- [ ] `berlin` and `shift+cmd+k`: the panel lies over the list, its field is empty, and a pick of Translate and of a quicklink gets `berlin`; escape shows `berlin` again
- [ ] `shift shift` as a global key for `quickOpen` opens and closes the launcher; `shift+a`, shift with a click and fast typing of capitals do not
- [ ] `rightcmd` as a global key runs on one tap of that side only, and typing is not slower while it is set
- [ ] the key of `docs/configuration.md` with `sips.resize` and `share.airdrop`: AirDrop opens with the smaller picture
- [ ] an entry of `share.mails` opens an email with the files selected in Finder, its address and its subject
- [ ] **States** lists Tailscale and the Plex server with On or Off, and `watch ` starts Tailscale when it is off
- [ ] The start page and the page of a plugin in the settings window say what a missing program is and how to install it
- [ ] Speak a Command with a word that fits several rows: the search opens, and "two" runs the second row; with your own voice
- [ ] Speak a Command shows its display in the theme of the list, light and dark (VoiceInput 0.2)
- [ ] "command layer project" shows the projects with that name, and a number opens one; "Reddit tab" goes to the tab
- [ ] a list of your own in `shell.lists`: its rows, its prefix, and a pick
- [ ] **States**: a pick on WiiM Source changes the source of the speaker
- [ ] `watch ` and a series opens its next episode in Plex in the browser, with the real server and token
- [ ] Open With… for a URL (once with Safari)
- [ ] `cmd+k` on a repository clones it; the same with `cmd+.` and a repository's page in front of the browser

Windows and other apps:
- [ ] **Spaces**: Add Desktop, go to it and back, Remove Desktop; Mission Control opens for a moment each time and closes again
- [ ] **Open Windows**: the window used before is first, a minimised one says so and comes out of the Dock when picked, one on another Space is reached
- [ ] with `"windows.provider": "raycast"`: Left Half through `cmd+k` on another window, Move to Next Screen. Rectangle, yabai and AeroSpace are not on this Mac
- [ ] with WezTerm open its panes are rows and a pick focuses one; with WezTerm closed there are none
- [ ] a shortcut of the Shortcuts app runs (you have none yet)
- [ ] a task in `tasks.json` (Open User Tasks makes the file) runs in the terminal
- [ ] with `"vscodebridge.enabled": true`: Find in Files and Go to File open in VS Code, which asks once
- [ ] Run Last Command Again and Run Recent Command…; a folder opened with `cmd+k` moves up in **zoxide**
- [ ] Developer: Inspect Context Keys, Show Performance, Set Log Level…
- [ ] an SSH host connects in the terminal and in the editor

Browser and web:
- [ ] **Bookmarks** and **History** list rows and a pick opens one, once Hammerspoon 2 has Full Disk Access; left off for now (owner, 2026-12-28)
- [ ] with Safari in front **Tabs** lists its tabs and a pick goes to one
- [ ] with a file in `sites/`: a key command reaches the page in Brave and a `js` command runs; with "Allow JavaScript from Apple Events" off, the alert says where to turn it on

Text, sound and calculation:
- [ ] with the cursor in a password field: Emoji & Symbols and a screen capture press no key and an alert names the app; Play/Pause gives an alert, and does the music react?

Your own tasks, and what is filled in (2027-01-02):
- [ ] a task with `${file}` or `${selectedText}` is first with `cmd+k` on a file and with `cmd+.` on selected text
- [ ] Add to the Right-Click Menu, then a right-click on selected text and on a file in Finder opens `context `, with the text or the file still found
- [ ] Set Keybinding… on a row opens the settings window at that row, and the next key pressed there is taken
- [ ] a shell command with `${input:…}` asks, and one with `"output": "window"` shows all it says
- [ ] Run Project Task… on a project asks for trust once and runs in the terminal
- [ ] a task of the type `open` with `dependsOn` a terminal task opens when the terminal is done, and not after ctrl+c there or a closed window
- [ ] the form of an input with a default has the default in its field

Search and ranking (2026-12-30):
- [ ] `zoom`: the one used last is first; `shift+return` runs it and the launcher stays, and VS Code or the browser zooms while it is open
- [ ] the page Search of the settings window: Use beside VS Code sets the row, and Use beside Command Layer brings it back
- [ ] On or Off beside Toggle Dark Mode, Toggle Microphone Mute and Toggle Full Screen is right, and changes after `shift+return`
- [ ] `~/` in the first list shows the home folder; `cmd+p`, a file's name and `:12` opens the editor at line 12
- [ ] Browser: New Tab, New Window and New Private Window from another app
- [ ] `cmd+k` on a menu item, Add to Favorites: it works from another app, and with its app closed
- [ ] the empty launcher: Recently used, then Other
- [ ] with "Call hs.onRelaunch" in Hammerspoon's Advanced settings, a click on its Dock icon opens the settings, not the console
- [ ] WiiM: `wiim ` lists both speakers with what they play; volume, source, preset, equaliser, repeat, output and sleep timer; Media Control shows the same rows
- [ ] `cmd+k`, Run without History: the row is not under Recently used
- [ ] `cmd+k`, Add Search Words… on an app: the word finds it
- [ ] `appmenus.apps`: the items of the named apps are in the first list from another app, and a pick runs them
- [ ] Send by Email: two files selected in Finder become the attachments of one new message
- [ ] Send with AirDrop: a file, a page and a selected text reach the phone; the window opens in front, and closing it says nothing
- [ ] **Displays**: a resolution that is kept, one that goes back by itself; the brightness of both displays; Make Main Display and back
- [ ] `settigns`, `theme` and `reboot` find System Settings, Toggle Dark Mode and Restart

Everyday commands (2026-12-29):
- [ ] Sleep, Start Screen Saver, Toggle Dark Mode; Empty Trash asks first; Restart, Shut Down and Log Out ask first
- [ ] Start Dictation with the cursor in a text field
- [x] **Emoji**: the grid opens fast, `lol` finds 😂, and a pick lands in the text field; typing stays quick
- [ ] Emoji & Symbols opens in the browser, VS Code and Notes, and a pick lands in the text field
- [ ] the settings window, a plugin's page: icons, an alias typed there, a command switched off and on
- [ ] close the launcher with a text and open it again: the text is there and selected; arrow up in the empty field brings back earlier texts, and moves in the list as before elsewhere
- [ ] cmd+k on Displays and on a list, Add to Favorites: it is on top of the empty launcher with its icon, and opens
- [ ] the page Applications in the settings window: an alias, a keybinding and the switch of an app
- [ ] `quickOpen.compact`: the empty launcher is only the field, arrow down shows the list, typing does too
- [ ] `quickOpen.screen` as `mouse`, with two screens
- [ ] an alias; Add to Favorites with `cmd+k` on an app, then it is first in the first list
- [ ] **Calendar** asks for access once and lists events, Show in Calendar goes to the day; Join Next Meeting; `remind tea in 20 min`

The command line tools (2026-12-29), each once its program is installed:
- [ ] **tldr**: a command, its examples, one copied; Describe Data… on a CSV file; `5 miles to km` and `20 usd to chf`; Fortune
- [x] Claude: `claude ` and a question opens in Claude's app
- [ ] Claude: Ask about Selected Text…; with `claude.openIn` as `terminal`, in Claude Code
- [ ] **uv**: the tools, with newer versions after a moment; Show Python Packages… on a project
- [ ] **Bluetooth**: the headphones connected and disconnected; Translate on selected text, once English and German are downloaded in System Settings
- [x] Claude sessions: `sessions ` lists them, and a pick opens that session in the Claude app
- [ ] New Session… (Claude) opens one in a project
- [ ] Welcome: the permissions are right, a button opens System Settings, a switch turns a plugin on and the page stays
- [ ] with `"quickOpen.preview": true`: **Files** shows a text, a picture and a folder beside the list; it goes with the list; the arrow keys stay quick
- [ ] a shell command with two questions shows a form; tab, return and escape work, and the app in front has the focus back
- [ ] a command whose program is missing (`>describe data`, DuckDB) is last and says what to install
- [ ] qBittorrent: switched on and with the address set, `qbittorrent ` shows the downloads and their speed changes; a pick pauses one and resumes it; Set API Key… when it asks for a sign-in
- [ ] Radarr and Sonarr: with an address set, `cmd+.` on an IMDb page opens the search with the title found
- [ ] Show QR Code for selected text, read by a phone; Read Aloud and Stop Reading

The key panels:
- [ ] the media controls look right, drawn by the Spoon KeyPanel, with the theme of the list
- [ ] a key sequence: `ctrl+alt+k` and then the keys of the example in `docs/configuration.md`; the tiles appear after a moment, and known keys act before they do
- [ ] app icons on tiles look right (a picture made of the panel was grey with one)

Apps, windows, dates and links (2027-01-01):
- [ ] Restart on an app, also one with unsaved work; Force Quit asks first
- [ ] Quit All Apps and Quit All but This leave Finder and Hammerspoon running, and an app can still ask to save; Hide Others
- [ ] Sleep Displays: they stay asleep. Toggle Hidden Files: Finder comes back with the change. Toggle Stage Manager works at once; On or Off is right beside both
- [ ] Set Volume to…, also on a display whose volume macOS cannot change
- [ ] after the update to macOS 27.3: the page that "Allow…" on the start page opens
- [ ] Maximise Height and Width, a fourth, a sixth, and a layout of your own in points, also added in the settings window with some fields empty
- [ ] Restore after Left Half and after Move to Next Screen, also with a terminal
- [ ] Save Arrangement…, move the windows, put them back: with two displays, with one unplugged, with a minimised window, and with one on another desktop
- [ ] with Raycast as provider: a fourth, a sixth, Maximise Width and Restore
- [ ] `80 + 20%`, `today + 30 days` and `time in tokyo` give one row each, and a pick copies it
- [ ] **Reminders** asks for access by a pick only, then lists; Complete Reminder on a test reminder, and on one that repeats
- [ ] an event in the next 15 minutes is on top of the empty launcher, which opens as fast as before; return joins the call
- [ ] a snippet of your own pastes into the app in front, also after a question; `${selectedText}` in it reads that app
- [ ] `revealIfOpen` goes to the open tab in Brave and in Safari; a link with `application` opens in that app
- [ ] `scholar networks` opens Google Scholar with its results (your own `quicklinks.links` replace the shipped ones)

Files, PDFs and links to commands (2027-01-01):
- [ ] Paste Latest Screenshot in Mail, Slack, a browser and a text editor; a new screenshot is found soon after its thumbnail is gone
- [ ] Split into Pages, Extract Text and Make Smaller, on PDFs selected in Finder and with `cmd+k`, also on the Desktop
- [ ] Add to Collection goes back to the list; "All N Items" in **Collection** opens the actions, and one runs on all
- [ ] with `"filedialog.enabled": true`: Go to Folder in Dialog in an Open and a Save dialog, as a window and as a sheet, also in TextEdit
- [ ] with URL Handler on: Copy Link on a command, its question is readable in full, and the copied link runs the command with its arguments
- [ ] Configure Command with the settings window closed and open: the row is visible, with the cursor in "New key"; Configure Plugin on a command and on a list

Rewriting, translating and small text tools (2027-01-01):
- [ ] Fix Spelling and Grammar in TextEdit, Mail and a browser field: it replaces the selection, and `cmd+z` brings the old text back
- [ ] something else selected while it works: the answer is only copied. In a password field nothing changes, and a message says so
- [ ] `good morning in german`: one row after a pause, and a pick copies it; `time in tokyo` and `20 km in miles` give no translation
- [ ] Generate Password pastes, and is not in Maccy's history
- [ ] Count Words, Copy Local IP Address and Copy Public IP Address

Your own files:
- [ ] a row from `spoons.methods` runs with a real Spoon
- [ ] a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager

- Q: Will you allow Hammerspoon 2 to control Terminal when macOS asks?
  - why: `terminal.run` in Terminal.app goes through AppleScript. macOS's prompt takes the focus and closes the launcher once. Finder and Brave are allowed already
  - options: done | later | drop

### Plugins
One item per plugin that is not built yet. The rules are in `CONTRIBUTING.md` and the Reference section of `devdocs/design.md`. If the contract does not fit, write a `Q!:` on the item with a proposal and stop.

#### The first round from the Raycast list, on screen
done when: seen on screen (owner)
- [ ] "ChatGPT: Ask" and a question opens ChatGPT with the question filled in or sent; "Ask about Selected Text…" too
- [ ] a key on `voice.dictate`: the words are in the app in front, held and tapped
- [ ] Dictate with `voice.words`, `voice.replace`, `voice.cleanUp` and `voice.mute`, with your own voice: the word is written right, the filler words are gone, the sound is off while it listens and comes back after
- [ ] **Downloads** lists the latest first; Copy and then `cmd+v` in Finder gives the file; Move to… moves it
- [ ] **Ports** lists a local server; Quit ends it
- [ ] Change Case… and Format JSON replace the selected text in an editor and in a browser

#### Accounts with a token, on screen
done when: seen on screen (owner)
- [ ] Set Token… of a plugin: the dialog is in front and hides what is typed; Cancel changes nothing
- [ ] the plugin's page in the settings window: Not set, Set…, Replace… and Remove, and the state changes without a reload; also while the plugin is off
- [ ] a made-up value for the token in `settings.json`: an alert that does not show it, and a mark in the editor
- [ ] Todoist, with an account: **Todoist** lists the same tasks as Todoist's Today; Complete, also on a task that repeats; Open in the browser and in the app; Add Task… with a date, a project and a priority; a wrong token asks for another
- [ ] Notion, with an account: **Notion** lists what was edited last, and finds a page and a database by title; a pick opens each in the browser, and with `notion.openIn` as `app` in Notion's app

#### The list drawn by RichChooser, on screen
done when: used for some days, and the owner says whether it becomes the default (owner)
- [x] tried with real keys: open, type, arrows, `cmd+k`, escape, the text from last time (2026-12-31)
- [ ] it looks right with your colours, in light and dark, and in the layout you like
- [ ] a theme for VS Code, and another for light mode, look right in the list
- [ ] the settings window shows the list on Appearance, and the picture follows each change
- [ ] the preview is beside it, and the list is on the right screen with two screens
- [ ] the mouse, the wheel, and a click on another app

#### Files, text, disks and Large Type, on screen
done when: seen on screen (owner)
- [ ] "Quick Look" on a file selected in Finder: the panel is in front, and closes with escape or its button
- [ ] "Rename…", "Compress" and "New Folder…" on files in Finder
- [ ] "Paste as Plain Text" and, with pandoc, "Paste as Markdown" of a part of a web page
- [ ] "Encode or Decode…" replaces the selected text; "Paste UUID" and "Copy Hash…"
- [ ] "Eject…" lists a stick or a disk image and ejects it, and says why when a file on it is open
- [ ] "Show in Large Type" and "Show … in Large Type": a short and a long text fill the screen, and a click or escape takes them away

#### Video, Linear and Slack, on screen
done when: seen on screen (owner)
- [ ] "Download Video" and "Download Audio of Video" on a page with a video: the terminal shows the progress, and QuickTime plays the file
- [ ] Linear, with an account: **Linear** lists your open issues, and a text finds others; a pick opens the issue; New Issue has the title
- [ ] Slack, with an account: the page for the new app has the name and the permissions filled in; **Slack** lists channels and people, and a pick opens each in Slack's app; **Slack Messages** finds messages

#### Docker, Obsidian and Zotero, on screen
done when: seen on screen (owner)
- [ ] **Docker Containers** lists the containers while OrbStack runs, with state and ports; without it the list says that Docker is not running
- [ ] Show Logs and Open a Shell open in the terminal; Open in Browser shows the page of a published port
- [ ] Stop, Start and Restart work, and Remove asks first
- [ ] **Obsidian Notes** lists the notes, and return opens one in Obsidian; with `cmd+k`, Reveal in Finder shows it
- [ ] New Note makes a note of that name; Open Daily Note opens today's; "Append to Daily Note" and a text adds it at the end
- [ ] **Zotero Library** finds an item by title, author, year and citation key as fast as you type; return shows it in Zotero
- [ ] Open PDF opens the PDF in Zotero; Copy Reference gives the reference in the style you want
- [ ] with Zotero closed, **Zotero Library** says that it is not running

#### Images, Apple Notes, Gemini and Perplexity, on screen
done when: seen on screen (owner)
- [ ] Resize Image…, Convert Image… and Rotate Image… on two pictures selected in Finder: the new files are beside them and look right, also for a photo of a phone held upright
- [ ] **Notes**: macOS asks once, the titles come, the note changed last is first, and a pick opens the note; how long the first list takes; whether notes in Recently Deleted are in it
- [ ] "Perplexity: Ask" and a question opens Perplexity with its answer; "Gemini: Ask" opens Gemini, an alert says that the question is copied, and `cmd+v` puts it there
- [ ] "New Note" and a text, and New Note from Selected Text with several lines: the note opens with its first line as the title
- [ ] **New** lists the commands and your templates; `new folder` and `new tab` find theirs
- [ ] New File… with Finder in front: `notes.txt` and `Makefile` both open; Open Templates Folder makes the folder the first time
- [ ] New File from Template…: a `.docx` opens in its app; a text with `${date}` and `${input:Name}` asks and is filled in
- [ ] Open Recent… with `cmd+k` on Preview, TextEdit and VS Code while another app is in front: the documents come, without the entry that clears the list
- [ ] `event Lunch with Anna tomorrow 12:30`: the row shows the right day and time, and a pick opens the event in Calendar, which asks for the calendar; the same for a whole day
- [ ] Copy When I Am Free, pasted into an email: the language, the format and the times agree with the calendar; a whole day shown as busy is missing, a holiday is not
- [ ] `#ff8800` in the first list: four rows with the colour as their icon; **Colours** after a pick with the Spoon ColorPicker
- [ ] **Find Spoons** lists the Spoons and marks the loaded ones; the copied line loads one
- [ ] `folders git`; `~/Downloads/` with `files.folderOrder` on `date`; Show Newest in Folder from Finder and with `cmd+k`
- [ ] Make GIF… and Make Smaller… on one video and on several selected in Finder, also an HDR video from an iPhone; the launcher works during a long one
- [ ] The first example of `docs/events.md` for the command line adds the reminder with its `&`; a command that is not in `urlhandler.commands` is refused with a message
- [ ] Start Focus…: without a shortcut it says what to make; with `Focus Work`, made by the steps in the docs, a Focus of 2 minutes starts and ends; one that ends after midnight
- [ ] Dismiss Notifications on a banner, on an alert with buttons such as Reply, on a stack, and with nothing there
- [ ] Move Favorite Up and Down several steps, close the launcher: the order is in `settings.json`, with its comments
- [ ] **Clipboard** for the first time: macOS asks for access to data from other apps, and the list is there after Allow; after Don't Allow a message says what to do; whether macOS asks again after Hammerspoon 2 was quit
- [ ] **Clipboard**: paste a formatted text, a link, two files from Finder and a picture; a file shows its name; a password copied from the password manager is not there
- [ ] a pasted DOI: its row is there at once, and the row from Zotero joins without moving the highlight
- [ ] **Papers**: finds the selected text, the page in front and the copied text; `cmd+.` on a selected reference offers the paper actions
- [ ] Copy Reference: the alert with a long reference is readable; Find in Zotero selects the item; without Wi-Fi, Copy BibTeX says that doi.org could not be reached
- [ ] `cmd+.` with a PDF in Preview: the file is a row with its actions; then VS Code, Word, Skim, Zotero and a PDF in the browser; no such row for a new document, a web page, a terminal or Finder
- [ ] Copy Path on a key of its own, in Preview and in Finder
- [ ] Append to Clipboard on a key: two quotes from Preview, the browser and Word, then pasted; refused after copying a file, a screenshot or a password, with the clipboard unchanged
- [ ] **Zellij Sessions**: the states are right, a pick goes to the WezTerm pane with the session, a detached one attaches, an exited one comes back with its tabs; New Session from **New**; Kill and Delete ask first
- [ ] **VPN Connections**: Proton VPN is there and Tailscale is not; a pick connects it or says what to do; after disconnecting it stays off

#### Plugin: browser session files and favicons
done when: `tests/browser.test.js` covers tabs read from Chromium's `Sessions/Session_*` file (format versions 1 and 3; any other is one problem) with no Automation permission, and a row's icon from the `Favicons` database
- Lua: `extensions/browser/session.lua`, `browser.lua` (favicons)
- uses: a `list` source with kept rows, a host service that reads a binary file, `cl.exec` (`sqlite3`), icon `{ path }`
- reference: `plugins/browser.js` (tabs through AppleScript, which this replaces for Chromium)
- note: needs a golden fixture of a session file; check first that `hs.fs` can read bytes
