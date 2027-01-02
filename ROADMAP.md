# Roadmap
A keyboard launcher for Hammerspoon 2, inspired by VS Code's command palette. What is done is in the [log](devdocs/log.md).

## In progress
- [ ] [The findings of the reviews](#the-findings-of-the-reviews)
- [ ] [Checks by script in place of by eye](#checks-by-script-in-place-of-by-eye)
## Todo
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Switch over from Hammerspoon 1](#switch-over-from-hammerspoon-1) (owner)
## Review
- [ ] [Read the documentation and the website](#read-the-documentation-and-the-website) (owner)
- [ ] [The list drawn by RichChooser, on screen](#the-list-drawn-by-richchooser-on-screen) (owner)
- [ ] [See it on screen](#see-it-on-screen) (owner)
## Ideas
- **New plugins**
  - Jira, with a token.
  - "VS Code: Run Project Task…". VS Code gives the task to the window used last, so the plugin has to check the folder (`devdocs/tasks-and-snippets.md`). Set aside (owner: "lets get back to this").
  - Radarr and Sonarr: show whether a title is there, add it after a question, and list what is downloading. The API keys go into the Keychain. Only the search is built (owner).
  - pandoc, to convert a file, and m1ddc, for an external screen.
  - Rows for the menu bar icons of other apps (`AXExtrasMenuBar`). An app that does not answer costs 1.5 s.
- **More in the plugins that are there**
  - Add the selected text to what is copied.
  - "Clone Repository…" on every page of a GitHub repository, such as an issue, and not only on its main page.
  - USB or Bluetooth beside each audio device.
  - Icon themes other than codicons, each a table as in `plugins/codicons.js`.
  - A view for the private media control plugin: commands in a key panel, with the owner's keys.
- **The list and the key panels**
  - Highlight the matched letters in the built-in list too. This needs styled row text in Hammerspoon 2.
  - Tags beside a row.
  - A right-click on a row shows its commands (`chooser.contextMenu`).
  - Key panels: `shift` and a letter for what is rarer or cannot be undone, and `/` to search the same rows in the list.
  - A presenter on `hs_menu-gt` (dmgerman/hammer2spoons): tiles with a letter, also on a Stream Deck. Read, and not run (`devdocs/log.md`).
  - Widgets with live content, such as the next event, from a Spoon that answers on this Mac only.
- **The engine**
  - A notification when a long command ends, with a button for its output (`hs.notify`).
  - A context key for "in a meeting", perhaps with `hs.camera`.
  - An id for each link and shell command of the person, so that keys, voice and `requires` treat it as any command.
  - Selected text through a copy when Accessibility gives none, as ReadAloud does.
  - Focus a running app with `app.activate(true)`, and use `launchOrFocus` only for others, as AppLauncher.spoon2 does. Compare the two in the app first.
  - `cl.lib(name)` for a private plugin, which now has to name `lib/` by its full path, and panel items with `icon`, `confirm`, `after` and `palette`.
  - Tests for `host/` and `init.js` with `hs2-mock` (github.com/hugoh/hs2-mock). Its chooser lacks what `host/presenter.js` uses, so it fits the small services only.
- **What a command requires,** the next steps once the owner has used it: another plugin is on; a place in the settings window; completion in an editor; escape while a command waits; switch a state off; "at least" beside "is equal to"; the home server's NAS and containers.
- **Voice** (`devdocs/voice.md`, and `devdocs/design.md`, "From a text to what runs")
  - A list of what was heard and what was picked, to work from real mistakes.
  - Clean the text while it is spoken, or Whisper or Siri AI in place of Apple's recogniser.
  - Several commands for one sentence, such as "turn the TV off and my light on", as one row (owner: "an idea for later").
  - Siri: a shortcut that passes a sentence on, without `hs2` (owner: "maybe for later").
  - A history of dictations, as text only, with a limit and a way to clear it.

## Topics

### Core
The contract with the plugins is `docs/write/reference.md`.

#### The findings of the reviews
done when: the jobs of the three batches are on `main`, and each of their points is in `devdocs/log.md` and no longer in [devdocs/reviews-2027-01-02.md](devdocs/reviews-2027-01-02.md)
The letters and numbers are those of that page. Batches 1 and 2 are done. The four jobs of batch 3 are in work, each on a branch (2027-01-02). Owner: "the fixes should be in proportion to the thing they fix".
- [ ] 3a, a simpler core: J1 to J4, J6, J9
- [ ] 3b, helpers of the extensions in place of copies: J10
- [ ] 3c, home page and a launcher to try in the browser: L18, L9
- [ ] 3d, a check without Hammerspoon: M7, M8 with J11 and H8
- [ ] the reviewers say yes to these, and they are in no batch. The owner decides (owner):
  - H3, `Show Problems` opens the page in the settings window and not a message (small)
  - H9, a command that reloads without your own extensions, to see if one of them is at fault (small)
  - F12, the result of a shell command is copied or pasted (small). It would be for a task now
  - L13, the list of plugins in the README becomes one sentence and a link (small)
  - I9, import of quicklinks and snippets from Raycast, if the owner has many there (medium)
- Not planned: C9, C11, C18 to C24, D8, E6 to E9 and B11 are rare, or only a wrong extension causes them: fix one when it happens. C16: look on screen first. C17 and C25 go away with J4 and J2. Also N7, N13, H6 and all that the page marks as later.

#### Read the documentation and the website
done when: the owner has read them and says that they describe the launcher as it is (owner)
- [ ] the short README and the pages in `docs/`
- [ ] after the push, Spoons2 first and then this repository: the overview of the extensions, with the pictures of Calculator, Git and Emoji, and some pages

#### Still pictures on the overview of the extensions
done when: each card of the overview shows a still picture of its example

#### Checks by script in place of by eye
done when: each check of "See it on screen" and of the plugins that a script can do is in `tests/app/` or a Node test, and ticked or taken out there
The helpers and the checks are built (`npm run test:app`, `docs/write/reference.md`, "Tests"), and the open checks are sorted. What a
script or a Node test shows is out of the lists below. The rest needs a person: a device, an account, a voice, a question of
macOS, or an eye. `npm run test:keys` also runs with real keys and windows, and each of its checks was seen passing on 2027-01-02.

#### New Terminal in VS Code does nothing
done when: New Terminal, picked with VS Code in front, opens a terminal (owner)
- the menu item is enabled and the click answers true, but no shell starts. The wait added in 0.15.0 is not the cause (`devdocs/log.md`)
- [ ] look at it together with the owner, in a VS Code window without work in it
- [ ] then Go to File…, Toggle Terminal and Toggle Sidebar

#### Switch over from Hammerspoon 1
done when: Hammerspoon 1 is off for some days and nothing is missed (owner)
Its scripts are ported to private files beside the launcher's, kept in the dotfiles, and on since 2026-12-28 on this Mac. Two
apps must not hold the same keys, so the ported parts go off before Hammerspoon 1 runs again.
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

The settings window and real devices:
- [ ] the settings window opens in front and takes typing; a list changed, a key recorded, a plugin switched off and on
- [ ] the settings window, seen on screen: the plugins under their categories, and the permissions on a plugin's page
- [ ] WiiM through its Spoon, tried with the real speaker
- [ ] the media stack, with the real servers: the token of Plex is entered again, and `plex.watch` works with `plex.address` as it is

From outside (`docs/automate/events.md`):
- [ ] the script with "Which branch" shows the list and prints the choice
- [ ] "Create Apple Shortcut" on a command opens Shortcuts, and after Add the shortcut runs the command
- [ ] a shortcut in the widget of Shortcuts on the desktop runs a command with a click

After batch 2 of the reviews (0.182.0):
- [ ] The line below the rows with three buttons (`Open ↩`, `Reveal in Finder ⌘↩`, `Commands ⌘K`) fits the width in each layout, also in `compact`. A click on the second one works
- [ ] `Explain Key…` with `cmd+enter`: the descriptions can be read and are not cut off too early
- [ ] `Make GIF…` on a long video: the hourglass appears in the menu bar after a second, `Running…` opens the list, and the sign goes away
- [ ] `Add Quicklink…` with a page in front offers that page
- [ ] in Files, `cmd+down` and `cmd+up` go in and out without a flicker
- [ ] in Files, `cmd+y`: how long Quick Look takes to appear. In the checks it was in front only after about six seconds
- [ ] the message about `shell.commands` is readable, and the page Shell Commands is enough to move the owner's entries
- [ ] `quickOpen.screen` as `mouse` and as `primary`, with two screens
- [ ] with Raycast: `Raycast: AI Chat` asks for a text, and Raycast opens with it in the field
- [ ] Website: print All default keys on paper. It has to fit on one sheet and be easy to read.
- [ ] Website: try two or three recipes with your own files. Each has to do what its page says.

After batch 1 of the reviews (0.180.0):
- [ ] Close two tabs with `shift+return` under `cmd+k`, then `escape`: the line says "0 selected"
- [ ] Escape while a picked command still asks the Mac for something: the launcher closes, and nothing opens later
- [ ] an entry with `"wehn"` in `keybindings.json`: the alert that names the field is easy to read
- [ ] "Copied" appears once on a row of Maccy and a menu path
- [ ] A list with `${query}` in `shell.lists`: the rows follow the typing without a flicker, and the icon of a row with an image is sharp
- [ ] after the next publication: `cmd+k` on the website finds a setting, and a copy button copies, in the owner's browser

After the review of all plugins:
- [ ] the page of a plugin in the settings window reads well with its new text

Files, projects and git:
- [ ] a list of apps with `presenter: "grid"`: the icons of the apps are sharp; the tiles of KeyPanel have their icons as before
- [ ] the key of `docs/configure/keys.md` with `sips.resize` and `share.airdrop`: AirDrop opens with the smaller picture
- [ ] an entry of `share.mails` opens an email with the files selected in Finder, its address and its subject
- [ ] **States** lists Tailscale and the Plex server with On or Off, and `watch ` starts Tailscale when it is off
- [ ] The start page and the page of a plugin in the settings window say what a missing program is and how to install it
- [ ] Speak a Command with your own voice, also "two" for the second row
- [ ] Speak a Command shows its display in the theme of the list, light and dark (VoiceInput 0.2)
- [ ] "command layer project" shows the projects with that name, and a number opens one; "Reddit tab" goes to the tab
- [ ] **States**: a pick on WiiM Source changes the source of the speaker
- [ ] `watch ` and a series opens its next episode in Plex in the browser, with the real server and token
- [ ] `cmd+k` on a repository clones it; the same with `cmd+.` and a repository's page in front of the browser

Windows and other apps:
- [ ] **Desktops**: Add Desktop, go to it and back, Remove Desktop; Mission Control opens for a moment each time and closes again
- [ ] **Open Windows**: one on another Space is reached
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
- [ ] Run Project Task… on a project runs in the terminal
- [ ] a task of the type `open` with `dependsOn` a terminal task does not open after ctrl+c there or a closed window

Profiles (2027-01-02):
- [ ] New Profile…: the form
- [ ] New Profile… with "Like" Raycast, Alfred, Spotlight and VS Code, each over a copy of Default: does it look and feel like the tool?
- [ ] the icons in Switch Profile… are drawn
- [ ] Delete Profile… on a test profile: it is in the Trash, and Default is active
- [ ] Import Profile…, and Run Project Task… in a project with a new `tasks.json`: below Yes and No is what can run, and it reads well

The window (2027-01-02):
- [ ] the line below the rows, in `large` and the other layouts: its look, and a click on Commands and on what return does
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
- [ ] `appmenus.apps`: a pick of an item runs it in the named app
- [ ] Send by Email: two files selected in Finder become the attachments of one new message
- [ ] Send with AirDrop: a file, a page and a selected text reach the phone; the window opens in front, and closing it says nothing
- [ ] **Displays**: a resolution that is kept, one that goes back by itself; the brightness of both displays; Make Main Display and back

Search after the review (2027-01-02, 0.179.0):
- [ ] the first rows for texts you type often are the ones you expect; `vsc` has the commands of VS Code before the app, until you pick the app once
- [ ] **Search Text in Files** and Notion: while you type, the old rows do not flicker, and they go when an answer takes long

Everyday commands (2026-12-29):
- [ ] Sleep, Start Screen Saver, Toggle Dark Mode
- [ ] Start Dictation with the cursor in a text field
- [ ] Emoji & Symbols opens in the browser, VS Code and Notes, and a pick lands in the text field
- [ ] the settings window, a plugin's page: icons, an alias typed there, a command switched off and on
- [ ] cmd+k on Displays, Add to Favorites: it has its icon on top of the empty launcher
- [ ] the page Applications in the settings window: an alias, a keybinding and the switch of an app
- [ ] `quickOpen.screen` as `mouse`, with two screens
- [ ] **Calendar**: Show in Calendar goes to the day; Join Next Meeting

The command line tools (2026-12-29), each once its program is installed:
- [ ] **tldr**: a command, its examples, one copied; Fortune
- [ ] AI: Ask about Selected Text… with Claude, and with another `ai.service`; with `claude.openIn` as `terminal`, in Claude Code
- [ ] **uv**: newer versions show after a moment
- [ ] **Bluetooth**: the headphones connected and disconnected; Translate on selected text, once English and German are downloaded in System Settings
- [ ] New Session… (Claude) opens one in a project
- [ ] Welcome: the permissions are right, a button opens System Settings, a switch turns a plugin on and the page stays
- [ ] qBittorrent: switched on and with the address set, `qbittorrent ` shows the downloads and their speed changes; a pick pauses one and resumes it; Set API Key… when it asks for a sign-in
- [ ] Radarr and Sonarr: with an address set, `cmd+.` on an IMDb page opens the search with the title found
- [ ] Read Aloud and Stop Reading

The key panels:
- [ ] the media controls look right, drawn by the Spoon KeyPanel, with the theme of the list
- [ ] app icons on tiles look right (a picture made of the panel was grey with one)

Apps, windows, dates and links (2027-01-01):
- [ ] Hide Others
- [ ] Sleep Displays: they stay asleep. Toggle Hidden Files: Finder comes back with the change. Toggle Stage Manager works at once
- [ ] Set Volume to…, also on a display whose volume macOS cannot change
- [ ] after the update to macOS 27.3: the page that "Allow…" on the start page opens
- [ ] Restore after Move to Next Screen, and for a terminal
- [ ] Save Arrangement…, move the windows, put them back: with two displays, with one unplugged, and with a window on another desktop
- [ ] with Raycast as provider: a fourth, a sixth, Maximise Width and Restore
- [ ] **Reminders** asks for access by a pick only; Complete Reminder on one that repeats
- [ ] `revealIfOpen` goes to the open tab in Brave and in Safari; a link with `application` opens in that app

Files, PDFs and links to commands (2027-01-01):
- [ ] the commands of the plugin Screenshots: the four pictures and the toolbar, as before in System
- [ ] Paste Latest Screenshot in Mail, Slack, a browser and a text editor; a new screenshot is found soon after its thumbnail is gone
- [ ] with `"filedialog.enabled": true`: Go to Folder in Dialog in an Open and a Save dialog, as a window and as a sheet, also in TextEdit
- [ ] with URL Handler on: Copy Link on a command, its question is readable in full, and the copied link runs the command with its arguments
- [ ] Configure Command with the settings window closed and open: the row is visible, with the cursor in "New key"; Configure Extension on a command and on a list

Rewriting, translating and small text tools (2027-01-01):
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
