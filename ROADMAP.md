# Roadmap
A keyboard launcher for Hammerspoon 2, inspired by VS Code's command palette. First release: v0.31.0 (2026-12-28).

## In progress
- [ ] [The findings of the reviews](#the-findings-of-the-reviews)
- [ ] [Settings window](#settings-window)
## Todo
- [ ] [README and documentation after the recent changes](#readme-and-documentation-after-the-recent-changes)
- [ ] [Checks by script in place of by eye](#checks-by-script-in-place-of-by-eye)
- [ ] [One page for each plugin](#one-page-for-each-plugin)
- [ ] [WiiM through its Spoon](#wiim-through-its-spoon)
- [ ] [The media stack through its Spoon](#the-media-stack-through-its-spoon)
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Switch over from Hammerspoon 1](#switch-over-from-hammerspoon-1) (owner)
## Review
- [ ] [See it on screen](#see-it-on-screen) (owner)
## Ideas
- **Plugins that could come next.** The owner picks. What is built is on [the website](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). Spoons are planned in the [roadmap of Spoons2](https://github.com/saemeon/Spoons2/blob/main/ROADMAP.md).
  - Small: add the selected text to what is copied.
  - Small to medium: Jira, with a token.
  - "VS Code: Run Project Task…", set aside by the owner (2027-01-02, "lets get back to this"). VS Code gives the task to the window used last, so our extension has to check the folder (`devdocs/tasks-and-snippets.md`).
- **Changes to the core or to the way of working.** No plugins: each changes how every list, command or key behaves. So each needs a design that the owner agrees to, and is built alone.
  - The first five are built ([devdocs/core-extensions.md](devdocs/core-extensions.md)): a command's result for the next one, sending the typed text, a modifier as a key, selecting several rows, and a grid.
  - Medium: widgets with live content, such as the next event: a Spoon that answers on this Mac only, for a widget app and for scripts.
- **Decided against** (`devdocs/log.md`): Dia, a chat window, a speed test, a tool for regular expressions, suggested keybindings.
- Voice, what is left to try (`devdocs/voice.md`): a list of what was heard and what was picked, to work from real mistakes; Whisper in place of Apple's recogniser; Siri, "maybe for later" (owner): a shortcut that passes a sentence on, by a way without `hs2`, or Siri AI once it is out of its preview.
- A history of dictations, as text only, with a limit and a way to clear it.
- Highlighting of matched letters: needs styled row text in Hammerspoon 2's chooser, an upstream change. The view already carries the positions.
- Beside a row: tags. Presenter work; the preview is built (`quickOpen.preview`). A web page as presenter opened in about twice the time (`devdocs/log.md`).
- A presenter on `hs_menu-gt` (dmgerman/hammer2spoons): a grid of tiles with a letter under each, and the same menu on a Stream Deck through `hs_streamdeckMenus-gt`. It has no typed search, so it fits views only; a picker can name its presenter now. `hs_interactive-gt` is a command registry: its `commands()` as rows, run with `callInteractively`, fits a `{ list, pick }` entry of `spoons.methods`. Read from their code and readme, not run (`devdocs/log.md`).
- From Raycast's settings pages (screenshots of the owner, 2026-12-29, "for completeness", to be discussed): suggested keybindings.
- From Raycast's built-in extensions, left out: contacts (no `hs.*` call), Focus, notes, typing practice, widgets, AI, MCP.
- Icon themes beyond codicons: each is a table in a plugin like `plugins/codicons.js`. The four window corners have no codicon and keep their SF Symbol.
- Tests for `host/` and `init.js` with `hs2-mock` (github.com/hugoh/hs2-mock, MIT, one author), as a devDependency with a pinned version. Its chooser mock lacks `refreshChoices`, `selectedRow`, `query` and more that `host/presenter.js` uses, so it fits the small services only.
- Focusing a running app with `app.activate(true)` and using `launchOrFocus` only when it is not running or has no window, as AppLauncher.spoon2 does. Compare the two in the app before changing `host/services/applications.js`.
- Right-click on a row shows its actions (`chooser.contextMenu`, `onContextMenuSelect`).
- The path of the open document in `context ` (`AXDocument` of the focused window), as CopyPath does.
- Selected text through a copy when Accessibility gives none, with the clipboard put back after, as ReadAloud does.
- Rows for VPN connections (`scutil --nc`) and for menu bar extras (`AXExtrasMenuBar`; an app that does not answer costs 1.5 s).
- The connection type (USB, Bluetooth) beside each audio device.
- A context key for "in a meeting", as WatchForMeeting has.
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
The contract is `docs/write/reference.md`, frozen at the git tag `contract-3`; since then only the optional row field `first`, the hook `picked` and the reading members of `cl` (settings, context keys, timings, log level) were added. Finished work is in `devdocs/log.md`.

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
- [x] a key for the highlighted row, set from the launcher: Set Keybinding… (2026-12-29)
- [x] a list leaves out a source that a plugin puts into it: `without` (2026-12-29)

#### The findings of the reviews
done when: the jobs of the three batches are on `main`, and each of their points is in `devdocs/log.md` and no longer in [devdocs/reviews-2027-01-02.md](devdocs/reviews-2027-01-02.md)
The letters and numbers are those of that page. The owner said yes to the three batches (2027-01-02). The jobs of a batch run at the same time, each in a session with a branch, and the next batch starts from the joined state. Owner: "the fixes should be in proportion to the thing they fix".
- [x] A1 to A16, B1 to B10: data, secrets, trust and search (0.179.0)
- [x] 1a, the engine: C1 to C5, C7, C8, C10, C12 to C15, D10, N2
- [x] 1b, mistakes in a person's files are shown: D1 to D5, D9, D12, H10
- [x] 1c, extensions: E1 to E5, C6, D6, D7, D11, F3, F4, F6, G1, H2
- [x] 1d, documentation and website: K1 to K23, L1 to L3, L11, L12, M2, M3, M6, M9, M10
- [x] 2a, the engine: G2, G3, G6, H1, H4, H5, F2, M1, N5
- [x] 2b, daily use: F1, F5, F7, F8, F9, F10, N3; the screen to open on; all recent folders of VS Code in Projects, from `~/.vscode-shared/sharedStorage/state.vscdb`, with its menu as the fallback
- [x] 2c, in place of Raycast: I6 with L6, I7, I8
- [x] 2d, website: L4, L5, L7, L8, L17, M4, M5
- [ ] 3a, a simpler core: J1 to J4, J6, J9. It comes after 1a and 2a, as it moves the code that they change
- [ ] 3b, helpers of the extensions in place of copies: J10
- [ ] 3c, home page and a launcher to try in the browser: L18, L9
- [ ] 3d, a check without Hammerspoon: M7, M8 with J11 and H8
- Not planned: C9, C11, C18 to C24, D8, E6 to E9 and B11 are rare, or only a wrong extension causes them: fix one when it happens. C16: look on screen first. C17 and C25 go away with J4 and J2. Also N7, N13, H6 and all that the page marks as later.

#### One page for each plugin
done when: each plugin that a person uses has a generated page, and the pages in `docs/` hold nothing that belongs to one plugin
What belongs to a plugin goes to the plugin, what is general stays general (owner, 2027-01-02).
The page follows Raycast's store (owner, 2027-01-02: "maybe we should go a similar route"):
  - head: icon, name, one sentence. Then the pictures, the longer text with its setup, the settings as a table (setting, needed, value), the commands each with a sentence, what it needs and its permissions, and what leaves the Mac
  - at the side: categories, requirements, the source file, report a bug, plugins of the same category
  - the index: a card for each plugin, by category, with a search
  - author, version and how to get it: a shipped plugin has those of the launcher, a Spoon those of its `spoon.json` and its `hs.spoons.use` line, a file by someone else the optional fields `author` and `version`
  - "Before you start": each requirement with its install line to copy
  - not taken: installs, which nothing counts, and a version history for each shipped plugin
- [x] new fields: a longer text, examples, permissions, categories, and a `description` for a command
- [x] the generator writes an index and the pages; the settings window groups by category
- [x] pages for Spoons too, also for one without a plugin, such as ScreenEffects: from `spoon.json` and its `bindings`. A list in the repository names them, beginning with Spoons2; a Spoon by strangers only when the owner adds it, as building the pages runs its code
- [x] pictures, as in sphinx-gallery: an example in a plugin's comment has steps (`type`, `press`), and the host of the tests plays them with made-up data, so each is a test too. `svg()` of RichChooser draws them when the site is built, and none is stored (2027-01-02)
- [x] the pages are made for the website and not stored, a Spoon brings its own text, and a page lists the Spoons of awesome-hs2 with what each brings to the launcher
- [ ] the owner has looked at the pictures of Calculator, Git and Emoji (owner)
- [ ] the owner has looked at the page Extensions, and at the website after the push: Spoons2 first, then this one (owner)
- [x] examples for the plugins that have something to show in the list
- [ ] a still picture on the cards of the overview
- [x] the texts about one plugin move out of the two guides
- [x] `devdocs/design.md` split: the contract to `docs/write/reference.md`, the table of plugins into the pages; layout, boundaries and reasons stay. `docs/plugins.md` becomes `docs/write/plugin.md`
- [x] the README has a few highlights and a link to the index; it says that the goal is a launcher with almost no restrictions (owner)
- [ ] the owner has looked at the overview on the website and at some pages (owner)
- [ ] the settings window, seen on screen: the plugins under their categories, and the permissions on a plugin's page (owner)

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

#### Checks by script in place of by eye
done when: each check of "See it on screen" and of the plugins that a script can do is in `tests/app/` or a Node test, and ticked or taken out there
The helpers and 62 checks are built (`npm run test:app`, `docs/write/reference.md`, "Tests"), and the open checks are sorted. What a
script or a Node test shows is out of the lists below. The rest needs a person: a device, an account, a voice, a question of
macOS, or an eye. `npm run test:keys` has 28 checks with real keys in TextEdit, all seen passing on 2027-01-02.
- [x] a way to start the checks without `hs2`, which goes off when the launcher is finished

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

From outside (`docs/automate/events.md`):
- [ ] the script with "Which branch" shows the list and prints the choice
- [ ] "Create Apple Shortcut" on a command opens Shortcuts, and after Add the shortcut runs the command
- [ ] a shortcut in the widget of Shortcuts on the desktop runs a command with a click

After batch 2 of the reviews (0.182.0):
- [ ] `cmd+k` on a project: `Open Project` is first, and New File and New Folder are there. On a sum: Copy and Paste first, then the commands for a text
- [ ] The line below the rows with three buttons (`Open ↩`, `Reveal in Finder ⌘↩`, `Commands ⌘K`) fits the width in each layout, also in `compact`. A click on the second one works
- [ ] `cmd+return` on a file shows it in Finder, on a sum pastes it into the app in front, on an emoji copies it
- [ ] `cmd+shift+a` in Files selects all rows, and the line says how many
- [ ] A command with two questions, such as `Letter.md` in the list `new ` (a template), shows "New File from Template 1/2" below the rows
- [ ] `Explain Key…` with `cmd+enter`: the descriptions can be read and are not cut off too early
- [ ] `Make GIF…` on a long video: the hourglass appears in the menu bar after a second, `Running…` opens the list, a pick stops it, ffmpeg is gone from Processes, and the sign goes away
- [ ] A change in `settings.json` gives `status.json` a new `loadedAt` within a second, and the launcher does not load twice
- [ ] an alias, a space and a text: the row shows the text, and return gives it to the command
- [ ] `Add Quicklink…` with a page in front asks for a name, and the link is then in the first list
- [ ] `Add Snippet…` with a selected text: the snippet is found and pasted
- [ ] with a profile like Raycast, backspace in an empty field goes back, and in a field with text it only deletes
- [ ] in Files, `cmd+down` on a folder shows what is in it and `cmd+up` goes back up, without a flicker
- [ ] in Files, `cmd+y` shows Quick Look, and the launcher is as expected afterwards
- [ ] a file opened with the launcher twice is first when its name is typed again
- [ ] the message about `shell.commands` is readable, and the page Shell Commands is enough to move the owner's entries
- [ ] `quickOpen.screen` as `mouse` and as `primary`, with two screens
- [ ] Projects has the older folders of VS Code too
- [ ] with Raycast: `Raycast: AI Chat` asks for a text, and Raycast opens with it in the field
- [ ] a folder in `scriptcommands.directories`: a script with an emoji as its icon, one with `fullOutput`, one with a password, one with three arguments in the form
- [ ] Website: print All default keys on paper. It has to fit on one sheet and be easy to read.
- [ ] Website: try two or three recipes with your own files. Each has to do what its page says.
- [ ] a task of your own in the background, such as `sleep 60`: `Show Running Commands…` stops it

After batch 1 of the reviews (0.180.0):
- [ ] `Quit` from the list of commands: return on an app asks to quit that one. `cmd+shift+s` on two apps gives checkboxes and "2 selected", and return asks for both
- [ ] Close two tabs with `shift+return` under `cmd+k`, then `escape`: the line says "0 selected"
- [ ] Escape while a picked command still asks the Mac for something: the launcher closes, and nothing opens later
- [ ] an entry with `"wehn"` in `keybindings.json` shows an alert that names the field, and its key does nothing
- [ ] `cmd+backspace` on a command, set in the settings window, runs it in the open launcher
- [ ] "Copied" appears once after `cmd+c`-like commands: on a sum, a file, a row of Maccy and a menu path
- [ ] `Paste` on a sum writes it into the app that was in front
- [ ] The right arrow adds the grey letters when the cursor is at the end, and moves the cursor when there are none
- [ ] A list with `${query}` in `shell.lists`: the rows follow the typing without a flicker, and the icon of a row with an image is sharp
- [ ] A list that leads to another: the second opens in the same window, and `escape` closes it
- [ ] A branch list with git missing or a broken repository shows the grey row with the reason
- [ ] with a new profile, `Open Settings (JSON)` makes a file whose second line leads to the page for AI agents
- [ ] after the next publication: `cmd+k` on the website finds a setting, and a copy button copies, in the owner's browser

After the review of all plugins:
- [ ] the page of a plugin in the settings window reads well with its new text

Files, projects and git:
- [ ] a list of apps with `presenter: "grid"`: the icons of the apps are sharp; the tiles of KeyPanel have their icons as before
- [ ] **Files**, then `tab` on three rows: each has a ✓ that can be seen, and `tab` does not leave the field in the built-in list
- [ ] `berlin` and `shift+cmd+k`: the panel lies over the list
- [ ] `shift shift` as a global key: shift with a click does not open the launcher
- [ ] the key of `docs/configure/keys.md` with `sips.resize` and `share.airdrop`: AirDrop opens with the smaller picture
- [ ] an entry of `share.mails` opens an email with the files selected in Finder, its address and its subject
- [ ] **States** lists Tailscale and the Plex server with On or Off, and `watch ` starts Tailscale when it is off
- [ ] The start page and the page of a plugin in the settings window say what a missing program is and how to install it
- [ ] Speak a Command with your own voice, also "two" for the second row
- [ ] Speak a Command shows its display in the theme of the list, light and dark (VoiceInput 0.2)
- [ ] "command layer project" shows the projects with that name, and a number opens one; "Reddit tab" goes to the tab
- [ ] **States**: a pick on WiiM Source changes the source of the speaker
- [ ] `watch ` and a series opens its next episode in Plex in the browser, with the real server and token
- [ ] Open With… for a URL (once with Safari)
- [ ] `cmd+k` on a repository clones it; the same with `cmd+.` and a repository's page in front of the browser

Windows and other apps:
- [ ] **Desktops**: Add Desktop, go to it and back, Remove Desktop; Mission Control opens for a moment each time and closes again
- [ ] **Open Windows**: the window used before is first, a minimised one says so and comes out of the Dock when picked, one on another Space is reached
- [ ] with `"windows.provider": "raycast"`: Left Half through `cmd+k` on another window, Move to Next Screen. Rectangle, yabai and AeroSpace are not on this Mac
- [ ] with WezTerm open its panes are rows and a pick focuses one; with WezTerm closed there are none
- [ ] a shortcut of the Shortcuts app runs (you have none yet)
- [ ] a task in `tasks.json` runs in the terminal
- [ ] with `"vscodebridge.enabled": true`: Find in Files and Go to File open in VS Code, which asks once
- [ ] a folder opened with `cmd+k` moves up in **zoxide**
- [ ] an SSH host connects in the terminal and in the editor

Browser and web:
- [ ] **Bookmarks** and **History** list rows and a pick opens one, once Hammerspoon 2 has Full Disk Access; left off for now (owner, 2026-12-28)
- [ ] with Safari in front **Tabs** lists its tabs and a pick goes to one
- [ ] with a file in `sites/`: a key command reaches the page in Brave and a `js` command runs; with "Allow JavaScript from Apple Events" off, the alert says where to turn it on

Text, sound and calculation:
- [ ] with the cursor in a password field: Emoji & Symbols and a screen capture press no key and an alert names the app; Play/Pause gives an alert, and does the music react?

Your own tasks, and what is filled in (2027-01-02):
- [ ] Add to the Right-Click Menu, then a right-click on selected text and on a file in Finder opens `context `, with the text or the file still found
- [x] Set Keybinding… on a row opens the settings window at that row, and the next key pressed there is taken
- [ ] Run Project Task… on a project runs in the terminal
- [ ] a task of the type `open` with `dependsOn` a terminal task does not open after ctrl+c there or a closed window

Profiles (2027-01-02):
- [ ] New Profile…: the form, and the key that opens the launcher still works after it
- [ ] Switch Profile… with a key: it says which one is active, and the settings window shows its name at the top
- [ ] New Profile… with "Like" Raycast, Alfred, Spotlight and VS Code, each over a copy of Default: does it look and feel like the tool?
- [ ] the icons in Switch Profile… are drawn
- [ ] Delete Profile… on a test profile: it is in the Trash, and Default is active
- [ ] Import Profile…, and Run Project Task… in a project with a new `tasks.json`: below Yes and No is what can run, and it reads well
- [ ] Copy Secret…: after 90 seconds `cmd+v` pastes nothing

The window (2027-01-02):
- [ ] the line below the rows, in `large` and the other layouts: its look, and a click on Commands and on what return does
- [x] grey letters after `~/Doc`, in line with the text, and `tab` adds them; no message about tab in the console
- [x] the right arrow with a real keyboard: at the end of the text it opens the commands on the row, and the text stays in the list behind the panel (RichChooser 0.31.1)
- [x] the selection mode with a real keyboard and RichChooser 0.27: `cmd+shift+s`, return and a click tick without a flicker, typing in between, `cmd+k`, escape
- [ ] "Quit" asks with checkboxes and `cmd+return` is the answer
- [ ] the numbers ⌘1 to ⌘0 on the rows, on since 0.178.0 (the keys: seen 2027-01-02); also in a chooser of your own with `rowKeys` (RichChooser 0.28), where a key ticks a checkbox
- [ ] `quickOpen.footerCommands` with two commands and a title: the line, a click, and the setting in the settings window

Secrets (2027-01-02):
- [ ] the Keychain: macOS asks before it gives an entry; after Allow it is copied, and Maccy does not have it
- [ ] Insert pastes the token into a text field, and the copy from before is back; in a password field it says that it is copied, and `cmd+v` works
- [ ] Show Value, for a long value too: it can be read, and goes away
- [ ] Proton Pass, with `proton-pass-cli` installed: sign in from the row, the list, an entry with several secrets; how long the list takes, and what it says when the session is locked
- [ ] 1Password, with its app: the question of the app and Touch ID, whether it asks at each opening of the list, the list, an entry with several secrets
- [ ] Bitwarden: sign in from the row, unlock with the master password and with Touch ID through its app, the list, an entry that asks for the master password again

Snippets in VS Code's form (2027-01-02):
- [ ] the pages Tasks and Snippets in the settings window: change an entry, add one, and look at the file
- [ ] `$0` in the middle: the cursor is there after pasting, in Mail and a browser
- [ ] Expand Prefix on a key: in Mail, VS Code and a browser; which of them does not say what is selected?

Search and ranking (2026-12-30):
- [ ] `zoom` and `shift+return`: VS Code or the browser zooms while the launcher stays open, and the one used last is first
- [ ] the page Search of the settings window: Use beside VS Code sets the row, and Use beside Command Layer brings it back
- [ ] On or Off beside Toggle Microphone Mute and Toggle Full Screen is right, and changes after `shift+return`, also beside Toggle Dark Mode
- [ ] Browser: New Tab, New Window and New Private Window from another app
- [ ] `cmd+k` on a menu item, Add to Favorites: it works from another app, and with its app closed
- [ ] with "Call hs.onRelaunch" in Hammerspoon's Advanced settings, a click on its Dock icon opens the settings, not the console
- [ ] WiiM: `wiim ` lists both speakers with what they play; volume, source, preset, equaliser, repeat, output and sleep timer; Media Control shows the same rows
- [ ] `cmd+k`, Add Search Words… on an app: the word finds it
- [ ] `appmenus.apps`: the items of the named apps are in the first list from another app, and a pick runs them
- [ ] Send by Email: two files selected in Finder become the attachments of one new message
- [ ] Send with AirDrop: a file, a page and a selected text reach the phone; the window opens in front, and closing it says nothing
- [ ] **Displays**: a resolution that is kept, one that goes back by itself; the brightness of both displays; Make Main Display and back

Search after the review (2027-01-02, 0.179.0):
- [ ] the first rows for texts you type often are the ones you expect; `vsc` has the commands of VS Code before the app, until you pick the app once
- [ ] `strasse` finds a title with Straße, with ß highlighted
- [ ] **Search Text in Files** and Notion: while you type, the old rows do not flicker, and they go when an answer takes long

Everyday commands (2026-12-29):
- [ ] Sleep, Start Screen Saver, Toggle Dark Mode; Empty Trash asks first; Restart, Shut Down and Log Out ask first
- [ ] Start Dictation with the cursor in a text field
- [x] **Emoji**: the grid opens fast, `lol` finds 😂, and a pick lands in the text field; typing stays quick
- [ ] Emoji & Symbols opens in the browser, VS Code and Notes, and a pick lands in the text field
- [ ] the settings window, a plugin's page: icons, an alias typed there, a command switched off and on
- [ ] cmd+k on Displays and on a list, Add to Favorites: both have their icon on top of the empty launcher
- [ ] the page Applications in the settings window: an alias, a keybinding and the switch of an app
- [ ] `quickOpen.screen` as `mouse`, with two screens
- [ ] **Calendar** asks for access once and lists events, Show in Calendar goes to the day; Join Next Meeting; `remind tea in 20 min`

The command line tools (2026-12-29), each once its program is installed:
- [ ] **tldr**: a command, its examples, one copied; Fortune
- [x] Claude: `claude ` and a question opens in Claude's app
- [ ] AI: Ask about Selected Text… with Claude, and with another `ai.service`; with `claude.openIn` as `terminal`, in Claude Code
- [ ] **uv**: newer versions show after a moment
- [ ] **Bluetooth**: the headphones connected and disconnected; Translate on selected text, once English and German are downloaded in System Settings
- [x] Claude sessions: `sessions ` lists them, and a pick opens that session in the Claude app
- [ ] New Session… (Claude) opens one in a project
- [ ] Welcome: the permissions are right, a button opens System Settings, a switch turns a plugin on and the page stays
- [ ] qBittorrent: switched on and with the address set, `qbittorrent ` shows the downloads and their speed changes; a pick pauses one and resumes it; Set API Key… when it asks for a sign-in
- [ ] Radarr and Sonarr: with an address set, `cmd+.` on an IMDb page opens the search with the title found
- [ ] Show QR Code for selected text, read by a phone; Read Aloud and Stop Reading

The key panels:
- [ ] the media controls look right, drawn by the Spoon KeyPanel, with the theme of the list
- [ ] app icons on tiles look right (a picture made of the panel was grey with one)

Apps, windows, dates and links (2027-01-01):
- [ ] Restart on an app, also one with unsaved work; Force Quit asks first
- [ ] Quit All Apps and Quit All but This leave Finder and Hammerspoon running, and an app can still ask to save; Hide Others
- [ ] Sleep Displays: they stay asleep. Toggle Hidden Files: Finder comes back with the change. Toggle Stage Manager works at once
- [ ] Set Volume to…, also on a display whose volume macOS cannot change
- [ ] after the update to macOS 27.3: the page that "Allow…" on the start page opens
- [ ] a layout of your own in points, added in the settings window with some fields empty
- [ ] Restore after Move to Next Screen, and for a terminal
- [ ] Save Arrangement…, move the windows, put them back: with two displays, with one unplugged, with a minimised window, and with one on another desktop
- [ ] with Raycast as provider: a fourth, a sixth, Maximise Width and Restore
- [ ] **Reminders** asks for access by a pick only, then lists; Complete Reminder on a test reminder, and on one that repeats
- [ ] an event in the next 15 minutes is on top of the empty launcher, which opens as fast as before; return joins the call
- [ ] `revealIfOpen` goes to the open tab in Brave and in Safari; a link with `application` opens in that app

Files, PDFs and links to commands (2027-01-01):
- [ ] the commands of the plugin Screenshots: the four pictures and the toolbar, as before in System
- [ ] Paste Latest Screenshot in Mail, Slack, a browser and a text editor; a new screenshot is found soon after its thumbnail is gone
- [ ] Split into Pages, Extract Text and Make Smaller, on PDFs selected in Finder, also on the Desktop
- [ ] with `"filedialog.enabled": true`: Go to Folder in Dialog in an Open and a Save dialog, as a window and as a sheet, also in TextEdit
- [ ] with URL Handler on: Copy Link on a command, its question is readable in full, and the copied link runs the command with its arguments
- [ ] Configure Command with the settings window closed and open: the row is visible, with the cursor in "New key"; Configure Extension on a command and on a list

Rewriting, translating and small text tools (2027-01-01):
- [ ] Fix Spelling and Grammar in Mail and a browser field: the suggestion is easy to read, return replaces the selection, and `cmd+z` brings the old text back
- [ ] Fix Spelling and Grammar in a password field: nothing changes, and a message says so

Your own files:
- [ ] a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager

- [ ] `terminal.run` in Terminal.app: macOS asks once if Hammerspoon 2 may control Terminal, which closes the launcher once. Click Allow (owner said yes, 2027-01-02)

### Plugins
One item per plugin that is not built yet. The rules are in `docs/write/contributing.md` and `docs/write/reference.md`. If the contract does not fit, write a `Q!:` on the item with a proposal and stop.

#### The first round from the Raycast list, on screen
done when: seen on screen (owner)
- [ ] "ChatGPT: Ask" and a question opens ChatGPT with the question filled in or sent; "Ask about Selected Text…" too
- [ ] a key on `voice.dictate`: the words are in the app in front, held and tapped; with `voice.confirm`, in the launcher first
- [ ] Dictate with `voice.words`, `voice.replace`, `voice.cleanUp` and `voice.mute`, with your own voice: the word is written right, the filler words are gone, the sound is off while it listens and comes back after
- [ ] **Downloads**: Copy and then `cmd+v` in Finder gives the file; Move to… moves it
- [ ] Change Case… replaces the selected text in a browser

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
- [ ] the settings window shows the list on Appearance, and the picture follows each change. It is an SVG since 0.176.0 (RichChooser 0.29): real icons, the shadow, sharp in a wide window
- [ ] the layouts and themes as pictures on Appearance (0.177.0, RichChooser 0.30): they come quickly after a reload, a click chooses one and the page stays where it is, Show All, Show Light Mode changes them too, and the layouts follow the theme
- [ ] the preview is beside it, and the list is on the right screen with two screens
- [ ] the mouse, the wheel, and a click on another app

#### Files, text, disks and Large Type, on screen
done when: seen on screen (owner)
- [ ] "Quick Look" on a file selected in Finder: the panel is in front, and closes with escape or its button
- [ ] "Rename…", "Compress" and "New Folder…" on files selected in Finder
- [ ] "Show in Large Type" and "Show … in Large Type": a short and a long text fill the screen, and a click or escape takes them away

#### Video, Linear and Slack, on screen
done when: seen on screen (owner)
- [ ] "Download Video" and "Download Audio of Video" on a page with a video: the terminal shows the progress, and QuickTime plays the file
- [ ] Linear, with an account: **Linear** lists your open issues, and a text finds others; a pick opens the issue; New Issue has the title
- [ ] Slack, with an account: the page for the new app has the name and the permissions filled in; **Slack** lists channels and people, and a pick opens each in Slack's app; **Slack Messages** finds messages

#### Docker, Obsidian and Zotero, on screen
done when: seen on screen (owner)
- [ ] Show Logs and Open a Shell open in the terminal; Open in Browser shows the page of a published port
- [ ] Stop, Start and Restart work, and Remove asks first
- [ ] **Obsidian Notes**: return opens the note in Obsidian; with `cmd+k`, Reveal in Finder shows it
- [ ] New Note makes a note of that name; Open Daily Note opens today's; "Append to Daily Note" and a text adds it at the end
- [ ] **Zotero Library** finds an item as fast as you type; return shows it in Zotero
- [ ] Open PDF opens the PDF in Zotero; the copied reference is in the style you want
- [ ] with Zotero closed, **Zotero Library** says that it is not running

#### Images, Apple Notes, Gemini and Perplexity, on screen
done when: seen on screen (owner)
- [ ] Resize Image…, Convert Image… and Rotate Image… on two pictures selected in Finder: the new files are beside them and look right, also for a photo of a phone held upright
- [ ] **Notes**: macOS asks once, the titles come, the note changed last is first, and a pick opens the note; how long the first list takes; whether notes in Recently Deleted are in it
- [ ] "Perplexity: Ask" and a question opens Perplexity with its answer; "Gemini: Ask" opens Gemini, an alert says that the question is copied, and `cmd+v` puts it there
- [ ] "New Note" and a text, and New Note from Selected Text with several lines: the note opens with its first line as the title
- [ ] New File… with Finder in front: `notes.txt` and `Makefile` both open; Open Templates Folder makes the folder the first time
- [ ] Open Recent… with `cmd+k` on Preview, TextEdit and VS Code while another app is in front: the documents come, without the entry that clears the list
- [ ] `event Lunch with Anna tomorrow 12:30`: a pick opens the event in Calendar, which asks for the calendar; the same for a whole day
- [ ] Copy When I Am Free, pasted into an email: the language, the format and the times agree with the calendar; a whole day shown as busy is missing, a holiday is not
- [ ] **Colors** after a pick with the Spoon ColorPicker
- [ ] Show Newest in Folder from Finder
- [ ] Make GIF… and Make Smaller… on one video and on several selected in Finder, also an HDR video from an iPhone; the launcher works during a long one
- [ ] The first example of `docs/automate/events.md` for the command line adds the reminder with its `&`; a command that is not in `urlhandler.commands` is refused with a message
- [ ] Start Focus…: without a shortcut it says what to make; with `Focus Work`, made by the steps in the docs, a Focus of 2 minutes starts and ends; one that ends after midnight
- [ ] Dismiss Notifications on a banner, on an alert with buttons such as Reply, on a stack, and with nothing there
- [ ] **Clipboard** for the first time: macOS asks for access to data from other apps, and the list is there after Allow; after Don't Allow a message says what to do; whether macOS asks again after Hammerspoon 2 was quit
- [ ] **Clipboard**: paste a formatted text, a link, two files from Finder and a picture; a file shows its name; a password copied from the password manager is not there
- [ ] a pasted DOI: the row from Zotero joins without moving the highlight
- [ ] **Papers**: finds the page in front and the copied text
- [ ] Copy Reference: the alert with a long reference is readable; Find in Zotero selects the item; without Wi-Fi, Copy BibTeX says that doi.org could not be reached
- [ ] `cmd+.` with a PDF in Preview: the file is a row with its actions; then VS Code, Word, Skim, Zotero and a PDF in the browser; no such row for a new document, a web page, a terminal or Finder
- [ ] Copy Path on a key of its own, in Preview and in Finder; in TextEdit it works
- [ ] Append to Clipboard on a key: two quotes from Preview, the browser and Word; refused after copying a file or a screenshot
- [ ] **Zellij Sessions**: the states are right, a pick goes to the WezTerm pane with the session, a detached one attaches, an exited one comes back with its tabs; New Session from **New**; Kill and Delete ask first
- [ ] **VPN Connections**: Tailscale is not there; a pick connects one or says what to do; after disconnecting it stays off

#### Plugin: browser session files and favicons
done when: `tests/browser.test.js` covers tabs read from Chromium's `Sessions/Session_*` file (format versions 1 and 3; any other is one problem) with no Automation permission, and a row's icon from the `Favicons` database
- Lua: `extensions/browser/session.lua`, `browser.lua` (favicons)
- uses: a `list` source with kept rows, a host service that reads a binary file, `cl.exec` (`sqlite3`), icon `{ path }`
- reference: `plugins/browser.js` (tabs through AppleScript, which this replaces for Chromium)
- note: needs a golden fixture of a session file; check first that `hs.fs` can read bytes
