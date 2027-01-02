# Roadmap
A keyboard launcher for Hammerspoon 2, inspired by VS Code's command palette. What is done is in the [log](devdocs/log.md).

| Kind | What it is | Who |
|---|---|---|
| [Build](#build) | New things that are agreed | agents |
| [Fix](#fix) | Faults that we know | agents, one with the owner |
| [Decide](#decide) | Questions that wait for an answer | owner |
| [Check](#check) | Built, and still to be seen or read | owner |
| [Ideas](#ideas) | Not agreed yet | owner picks |

## In progress
## Todo
- [ ] [Open decisions](#open-decisions) (owner)
- [ ] [New Terminal in VS Code does nothing](#new-terminal-in-vs-code-does-nothing) (owner)
- [ ] [Switch over from Hammerspoon 1](#switch-over-from-hammerspoon-1) (owner)
## Review
- [ ] [Read the documentation and the website](#read-the-documentation-and-the-website) (owner)
- [ ] [See it on screen](#see-it-on-screen) (owner)
## Ideas
Not agreed. The owner picks. More features, with the effort for each, are in [devdocs/features.md](devdocs/features.md), status "open".

- **New plugins**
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
The contract with the plugins is `docs/write/reference.md`, and the rules for a new one are in `docs/write/contributing.md`. If the contract does not fit, write a `Q!:` on the item with a proposal and stop.

### Build

#### Still pictures on the overview of the extensions
done when: each card of the overview shows a still picture of its example

#### Plugin: browser session files and favicons
done when: `tests/browser.test.js` covers tabs read from Chromium's `Sessions/Session_*` file (format versions 1 and 3; any other is one problem) with no Automation permission, and a row's icon from the `Favicons` database
- Lua: `extensions/browser/session.lua`, `browser.lua` (favicons)
- uses: a `list` source with kept rows, a host service that reads a binary file, `cl.exec` (`sqlite3`), icon `{ path }`
- reference: `plugins/browser.js` (tabs through AppleScript, which this replaces for Chromium)
- note: needs a golden fixture of a session file; check first that `hs.fs` can read bytes

### Fix

#### New Terminal in VS Code does nothing
done when: New Terminal, picked with VS Code in front, opens a terminal (owner)
- the menu item is enabled and the click answers true, but no shell starts. The wait added in 0.15.0 is not the cause (`devdocs/log.md`)
- [ ] look at it together with the owner, in a VS Code window without work in it
- [ ] then Go to File…, Toggle Terminal and Toggle Sidebar

#### Rare faults from the reviews
done when: each is fixed or happened to nobody for some months
Nobody works on these. They are rare, or only a wrong extension causes them: fix one when it happens. The letters are those of [devdocs/reviews-2027-01-02.md](devdocs/reviews-2027-01-02.md).
- very long texts are slow (B11)
- the list behind `cmd+k` can keep its old rows after an action that stays (C16). A fix makes each letter in the panel slower, so look on screen first
- keys, lists and results from an extension at the edges (C18 to C24)
- the first list switched off gives only an alert (D8)
- programs without a time limit, and the other points on extensions (E6 to E9)

### Decide

#### Open decisions
done when: each question has an answer (owner)
- Q: Which of the small leftovers of the reviews do we build?
  - why: the reviewers say yes to them, and they are in no batch. H3: `Show Problems` opens the page in the settings window. H9: a reload without your own extensions, to see if one is at fault. F12: the result of a command line is copied or pasted. I9: import of quicklinks and snippets from Raycast
  - options: H3, H9 and F12 | all four | none
  - proposed: H3, H9 and F12. I9 only if you have many entries in Raycast
- Q: Does RichChooser become the default for the list?
  - why: it has the themes, the picture beside a row and the highlighted letters, and it is one more Spoon to install
  - options: yes | no | later
  - proposed: later, after some days of use
- Q: Does `check.js` need `--plugins` to load plugins from another folder, such as your dotfiles?
  - why: loading a plugin runs its code. Without it, commands of these plugins are warnings
  - options: yes, as it is built | no, load them always
  - proposed: yes, as it is built
- Q: Does the launcher to try stay on the home page of the website?
  - why: it works with made-up data and loads 205 KB on a click. Try it first
  - options: stays | goes
  - proposed: stays

### Check

#### Read the documentation and the website
done when: the owner has read them and says that they describe the launcher as it is (owner)
- [ ] the short README and the pages in `docs/`
- [ ] after the push, Spoons2 first and then this repository: the overview of the extensions, with the pictures of Calculator, Git and Emoji, and some pages

#### See it on screen
done when: each line below is seen on screen and gone, or its fault is an item under "Fix" (owner)
All of this is built and tested by script. What a script can see is not in this list (`npm run test:app`, `npm run test:keys`). What is left needs your eye, your voice, a device, an account or a question of macOS. Delete a line once you saw it work.

**The launcher's window and keys**
- [ ] in Select Several the line below the rows says `Select ↩ · Commands · Cancel esc`, and in a question for several answers `Choose ↩` and `Select`
- [ ] with `quickOpen.compact`: only the field, and `down` or a letter shows the list
- [ ] grey completion behind the text, and tab takes it; `up` in the empty field brings back the last text, `up` again the one before
- [ ] a command that asks Yes or No, such as Empty Trash: No and escape go back, and `cmd+k` there does nothing
- [ ] `cmd+k` on a row and `shift+return` on an action that changes the list: does the list behind show the old rows? (C16)
- [ ] the line below the rows with its three buttons (`Open ↩`, `Reveal in Finder ⌘↩`, `Commands ⌘K`): it looks right and fits the width in each layout, also in `compact` and `large`, and a click on each works
- [ ] the list drawn by RichChooser looks right with your colours, in light and dark, and in the layout you like
- [ ] a theme for VS Code, and another for light mode, look right in the list
- [ ] the preview is beside the list, and the list is on the right screen with two screens
- [ ] in the list: the mouse, the wheel, and a click on another app
- [ ] a list of apps with `presenter: "grid"`: the icons of the apps are sharp; the tiles of KeyPanel have their icons as before
- [ ] the media controls look right, drawn by the Spoon KeyPanel, with the theme of the list
- [ ] app icons on tiles look right (a picture made of the panel was grey with one)
- [ ] `Explain Key…` with `cmd+enter`: the descriptions can be read and are not cut off too early
- [ ] `quickOpen.screen` as `mouse` and as `primary`, with two screens
- [ ] Close two tabs with `shift+return` under `cmd+k`, then `escape`: the line says "0 selected"
- [ ] Escape while a picked command still asks the Mac for something: the launcher closes, and nothing opens later
- [ ] "Copied" appears once on a row of Maccy and a menu path
- [ ] "Quit" asks with checkboxes and `cmd+return` is the answer
- [ ] the numbers ⌘1 to ⌘0 on the rows, on since 0.178.0 (the keys: seen 2027-01-02); also in a chooser of your own with `rowKeys` (RichChooser 0.28), where a key ticks a checkbox
- [ ] `quickOpen.footerCommands` with two commands and a title: the line, a click, and the setting in the settings window
- [ ] `zoom` and `shift+return`: VS Code or the browser zooms while the launcher stays open, and the one used last is first
- [ ] the first rows for texts you type often are the ones you expect; `vsc` has the commands of VS Code before the app, until you pick the app once
- [ ] **Search Text in Files** and Notion: while you type, the old rows do not flicker, and they go when an answer takes long
- [ ] cmd+k on Displays, Add to Favorites: it has its icon on top of the empty launcher
- [ ] `cmd+k` on a menu item, Add to Favorites: it works from another app, and with its app closed

**The settings window and profiles**
- [ ] the settings window opens in front and takes typing; a list changed, a key recorded, a plugin switched off and on
- [ ] the settings window, seen on screen: the plugins under their categories, and the permissions on a plugin's page
- [ ] the page of a plugin in the settings window reads well with its new text
- [ ] the settings window, a plugin's page: icons, an alias typed there, a command switched off and on
- [ ] the page Applications in the settings window: an alias, a keybinding and the switch of an app
- [ ] the pages Tasks and Snippets in the settings window: change an entry, add one, and look at the file
- [ ] the page Search of the settings window: Use beside VS Code sets the row, and Use beside Command Layer brings it back
- [ ] Configure Command with the settings window closed and open: the row is visible, with the cursor in "New key"; Configure Extension on a command and on a list
- [ ] the settings window shows the list on Appearance, and the picture follows each change. It is an SVG since 0.176.0 (RichChooser 0.29): real icons, the shadow, sharp in a wide window
- [ ] the layouts and themes as pictures on Appearance (0.177.0, RichChooser 0.30): they come quickly after a reload, a click chooses one and the page stays where it is, Show All, Show Light Mode changes them too, and the layouts follow the theme
- [ ] The start page and the page of a plugin in the settings window say what a missing program is and how to install it
- [ ] Welcome: the permissions are right, a button opens System Settings, a switch turns a plugin on and the page stays
- [ ] New Profile…: the form
- [ ] New Profile… with "Like" Raycast, Alfred, Spotlight and VS Code, each over a copy of Default: does it look and feel like the tool?
- [ ] the icons in Switch Profile… are drawn
- [ ] Delete Profile… on a test profile: it is in the Trash, and Default is active
- [ ] Import Profile…, and Run Project Task… in a project with a new `tasks.json`: below Yes and No is what can run, and it reads well

**Your own entries: tasks, snippets, lists, scripts**
- [ ] in VS Code, `settings.json` completes the commands in `quickOpen.fallbacks`; with the entry in `json.schemas` from `docs/configure/keys.md`, `keybindings.json` completes `command` and marks a wrong field
- [ ] a task in a terminal with another one after it runs both
- [ ] the message about `shell.commands` is readable, and the page Shell Commands is enough to move the owner's entries
- [ ] a task of your own, and Run Project Task… on a project, run in the terminal
- [ ] a task of the type `open` with `dependsOn` a terminal task does not open after ctrl+c there or a closed window
- [ ] Add to the Right-Click Menu, then a right-click on selected text and on a file in Finder opens `context `, with the text or the file still found
- [ ] an entry with `"wehn"` in `keybindings.json`: the alert that names the field is easy to read
- [ ] A list with `${query}` in `shell.lists`: the rows follow the typing without a flicker, and the icon of a row with an image is sharp
- [ ] `$0` in the middle: the cursor is there after pasting, in Mail and a browser
- [ ] Expand Prefix on a key: in Mail, VS Code and a browser; which of them does not say what is selected?
- [ ] a command with `when: "!online"` shows after Wi-Fi is turned off, and one with `when: "clipboard"` stays away after a copy from the password manager
- [ ] the script with "Which branch" shows the list and prints the choice
- [ ] "Create Apple Shortcut" on a command opens Shortcuts, and after Add the shortcut runs the command
- [ ] a shortcut in the widget of Shortcuts on the desktop runs a command with a click
- [ ] a shortcut of the Shortcuts app runs (you have none yet)
- [ ] the key of `docs/configure/keys.md` with `sips.resize` and `share.airdrop`: AirDrop opens with the smaller picture
- [ ] with URL Handler on: Copy Link on a command, its question is readable in full, and the copied link runs the command with its arguments
- [ ] The first example of `docs/automate/events.md` for the command line adds the reminder with its `&`; a command that is not in `urlhandler.commands` is refused with a message

**Files, pictures, PDFs and video**
- [ ] the home folder is `~` in Files, Collection and Projects
- [ ] Compress, Make Smaller (PDF), Resize Image and Make GIF put their file beside the original, and a second one gets a 2
- [ ] the small pictures of Screenshots show, also when the list is opened twice quickly
- [ ] in Files, `cmd+down` and `cmd+up` go in and out without a flicker
- [ ] in Files, `cmd+y`: how long Quick Look takes to appear. In the checks it was in front only after about six seconds
- [ ] "Quick Look" on a file selected in Finder: the panel is in front, and closes with escape or its button
- [ ] "Rename…", "Compress" and "New Folder…" on files selected in Finder
- [ ] New File… with Finder in front: `notes.txt` and `Makefile` both open; Open Templates Folder makes the folder the first time
- [ ] Show Newest in Folder from Finder
- [ ] Open Recent… with `cmd+k` on Preview, TextEdit and VS Code while another app is in front: the documents come, without the entry that clears the list
- [ ] **Downloads**: Copy and then `cmd+v` in Finder gives the file; Move to… moves it
- [ ] Resize Image…, Convert Image… and Rotate Image… on two pictures selected in Finder: the new files are beside them and look right, also for a photo of a phone held upright
- [ ] `Make GIF…` on a long video: the hourglass appears in the menu bar after a second, `Running…` opens the list, and the sign goes away
- [ ] Make GIF… and Make Smaller… on one video and on several selected in Finder, also an HDR video from an iPhone; the launcher works during a long one
- [ ] the commands of the plugin Screenshots: the four pictures and the toolbar, as before in System
- [ ] Paste Latest Screenshot in Mail, Slack, a browser and a text editor; a new screenshot is found soon after its thumbnail is gone
- [ ] with `"filedialog.enabled": true`: Go to Folder in Dialog in an Open and a Save dialog, as a window and as a sheet, also in TextEdit
- [ ] `cmd+.` with a PDF in Preview: the file is a row with its actions; then VS Code, Word, Skim, Zotero and a PDF in the browser; no such row for a new document, a web page, a terminal or Finder
- [ ] Copy Path on a key of its own, in Preview and in Finder; in TextEdit it works

**Apps, windows, displays and the Mac**
- [ ] **Desktops**: Add Desktop, go to it and back, Remove Desktop; Mission Control opens for a moment each time and closes again
- [ ] **Open Windows**: one on another Space is reached
- [ ] with `"windows.provider": "raycast"`: Left Half through `cmd+k` on another window, Move to Next Screen. Rectangle, yabai and AeroSpace are not on this Mac
- [ ] with Raycast as provider: a fourth, a sixth, Maximise Width and Restore
- [ ] Restore after Move to Next Screen, and for a terminal
- [ ] Save Arrangement…, move the windows, put them back: with two displays, with one unplugged, and with a window on another desktop
- [ ] `appmenus.apps`: a pick of an item runs it in the named app
- [ ] **Displays**: a resolution that is kept, one that goes back by itself; the brightness of both displays; Make Main Display and back
- [ ] Hide Others
- [ ] Sleep Displays: they stay asleep. Toggle Hidden Files: Finder comes back with the change. Toggle Stage Manager works at once
- [ ] Set Volume to…, also on a display whose volume macOS cannot change
- [ ] On or Off beside Toggle Microphone Mute and Toggle Full Screen is right, and changes after `shift+return`, also beside Toggle Dark Mode
- [ ] Sleep, Start Screen Saver, Toggle Dark Mode
- [ ] Start Focus…: without a shortcut it says what to make; with `Focus Work`, made by the steps in the docs, a Focus of 2 minutes starts and ends; one that ends after midnight
- [ ] Dismiss Notifications on a banner, on an alert with buttons such as Reply, on a stack, and with nothing there
- [ ] **Bluetooth**: the headphones connected and disconnected; Translate on selected text, once English and German are downloaded in System Settings
- [ ] **VPN Connections**: Tailscale is not there; a pick connects one or says what to do; after disconnecting it stays off
- [ ] **States** lists Tailscale and the Plex server with On or Off, and `watch ` starts Tailscale when it is off
- [ ] with "Call hs.onRelaunch" in Hammerspoon's Advanced settings, a click on its Dock icon opens the settings, not the console
- [ ] after the update to macOS 27.3: the page that "Allow…" on the start page opens

**Text, clipboard and voice**
- [ ] with the cursor in a password field: Emoji & Symbols and a screen capture press no key and an alert names the app; Play/Pause gives an alert, and does the music react?
- [ ] Emoji & Symbols opens in the browser, VS Code and Notes, and a pick lands in the text field
- [ ] Fix Spelling and Grammar in a password field: nothing changes, and a message says so
- [ ] Change Case… replaces the selected text in a browser
- [ ] "Show in Large Type" and "Show … in Large Type": a short and a long text fill the screen, and a click or escape takes them away
- [ ] **Clipboard** for the first time: macOS asks for access to data from other apps, and the list is there after Allow; after Don't Allow a message says what to do; whether macOS asks again after Hammerspoon 2 was quit
- [ ] **Clipboard**: paste a formatted text, a link, two files from Finder and a picture; a file shows its name; a password copied from the password manager is not there
- [ ] Append to Clipboard on a key: two quotes from Preview, the browser and Word; refused after copying a file or a screenshot
- [ ] **Colors** after a pick with the Spoon ColorPicker
- [ ] Read Aloud and Stop Reading
- [ ] Start Dictation with the cursor in a text field
- [ ] a key on `voice.dictate`: the words are in the app in front, held and tapped; with `voice.confirm`, in the launcher first
- [ ] Dictate with `voice.words`, `voice.replace`, `voice.cleanUp` and `voice.mute`, with your own voice: the word is written right, the filler words are gone, the sound is off while it listens and comes back after
- [ ] Speak a Command with your own voice, also "two" for the second row
- [ ] Speak a Command shows its display in the theme of the list, light and dark (VoiceInput 0.2)
- [ ] "command layer project" shows the projects with that name, and a number opens one; "Reddit tab" goes to the tab

**Browser, web, sharing and questions to an AI**
- [ ] `Add Quicklink…` with a page in front offers that page
- [ ] **Bookmarks** and **History** list rows and a pick opens one, once Hammerspoon 2 has Full Disk Access; left off for now (owner, 2026-12-28)
- [ ] with Safari in front **Tabs** lists its tabs and a pick goes to one
- [ ] with a file in `sites/`: a key command reaches the page in Brave and a `js` command runs; with "Allow JavaScript from Apple Events" off, the alert says where to turn it on
- [ ] Browser: New Tab, New Window and New Private Window from another app
- [ ] `revealIfOpen` goes to the open tab in Brave and in Safari; a link with `application` opens in that app
- [ ] "Download Video" and "Download Audio of Video" on a page with a video: the terminal shows the progress, and QuickTime plays the file
- [ ] Send by Email: two files selected in Finder become the attachments of one new message
- [ ] an entry of `share.mails` opens an email with the files selected in Finder, its address and its subject
- [ ] Send with AirDrop: a file, a page and a selected text reach the phone; the window opens in front, and closing it says nothing
- [ ] AI: Ask about Selected Text… with Claude, and with another `ai.service`; with `claude.openIn` as `terminal`, in Claude Code
- [ ] "ChatGPT: Ask" and a question opens ChatGPT with the question filled in or sent; "Ask about Selected Text…" too
- [ ] "Perplexity: Ask" and a question opens Perplexity with its answer; "Gemini: Ask" opens Gemini, an alert says that the question is copied, and `cmd+v` puts it there
- [ ] with Raycast: `Raycast: AI Chat` asks for a text, and Raycast opens with it in the field

**Calendar, notes and research**
- [ ] **Calendar**: Show in Calendar goes to the day; Join Next Meeting
- [ ] **Reminders** asks for access by a pick only; Complete Reminder on one that repeats
- [ ] `event Lunch with Anna tomorrow 12:30`: a pick opens the event in Calendar, which asks for the calendar; the same for a whole day
- [ ] Copy When I Am Free, pasted into an email: the language, the format and the times agree with the calendar; a whole day shown as busy is missing, a holiday is not
- [ ] **Notes**: macOS asks once, the titles come, the note changed last is first, and a pick opens the note; how long the first list takes; whether notes in Recently Deleted are in it
- [ ] "New Note" and a text, and New Note from Selected Text with several lines: the note opens with its first line as the title
- [ ] **Obsidian Notes**: return opens the note in Obsidian; with `cmd+k`, Reveal in Finder shows it
- [ ] New Note makes a note of that name; Open Daily Note opens today's; "Append to Daily Note" and a text adds it at the end
- [ ] **Zotero Library** finds an item as fast as you type; return shows it in Zotero
- [ ] Open PDF opens the PDF in Zotero; the copied reference is in the style you want
- [ ] with Zotero closed, **Zotero Library** says that it is not running
- [ ] a pasted DOI: the row from Zotero joins without moving the highlight
- [ ] **Papers**: finds the page in front and the copied text
- [ ] Copy Reference: the alert with a long reference is readable; Find in Zotero selects the item; without Wi-Fi, Copy BibTeX says that doi.org could not be reached

**Terminal and development**
- [ ] `terminal.run` in Terminal.app: macOS asks once if Hammerspoon 2 may control Terminal, which closes the launcher once. Click Allow (owner said yes, 2027-01-02)
- [ ] with WezTerm open its panes are rows and a pick focuses one; with WezTerm closed there are none
- [ ] an SSH host connects in the terminal and in the editor
- [ ] **Zellij Sessions**: the states are right, a pick goes to the WezTerm pane with the session, a detached one attaches, an exited one comes back with its tabs; New Session from **New**; Kill and Delete ask first
- [ ] a folder opened with `cmd+k` moves up in **zoxide**
- [ ] Show Logs and Open a Shell open in the terminal; Open in Browser shows the page of a published port
- [ ] Stop, Start and Restart work, and Remove asks first
- [ ] `cmd+k` on a repository clones it; the same with `cmd+.` and a repository's page in front of the browser
- [ ] with `"vscodebridge.enabled": true`: Find in Files and Go to File open in VS Code, which asks once
- [ ] New Session… (Claude) opens one in a project
- [ ] **tldr**: a command, its examples, one copied; Fortune
- [ ] **uv**: newer versions show after a moment

**Secrets, and accounts with a token**
- [ ] the Keychain: macOS asks before it gives an entry; after Allow it is copied, and Maccy does not have it
- [ ] Insert pastes the token into a text field, and the copy from before is back; in a password field it says that it is copied, and `cmd+v` works
- [ ] Show Value, for a long value too: it can be read, and goes away
- [ ] Proton Pass, with `proton-pass-cli` installed: sign in from the row, the list, an entry with several secrets; how long the list takes, and what it says when the session is locked
- [ ] 1Password, with its app: the question of the app and Touch ID, whether it asks at each opening of the list, the list, an entry with several secrets
- [ ] Bitwarden: sign in from the row, unlock with the master password and with Touch ID through its app, the list, an entry that asks for the master password again
- [ ] Set Token… of a plugin: the dialog is in front and hides what is typed; Cancel changes nothing
- [ ] the plugin's page in the settings window: Not set, Set…, Replace… and Remove, and the state changes without a reload; also while the plugin is off
- [ ] a made-up value for the token in `settings.json`: an alert that does not show it, and a mark in the editor
- [ ] Todoist, with an account: **Todoist** lists the same tasks as Todoist's Today; Complete, also on a task that repeats; Open in the browser and in the app; Add Task… with a date, a project and a priority; a wrong token asks for another
- [ ] Notion, with an account: **Notion** lists what was edited last, and finds a page and a database by title; a pick opens each in the browser, and with `notion.openIn` as `app` in Notion's app
- [ ] Linear, with an account: **Linear** lists your open issues, and a text finds others; a pick opens the issue; New Issue has the title
- [ ] Slack, with an account: the page for the new app has the name and the permissions filled in; **Slack** lists channels and people, and a pick opens each in Slack's app; **Slack Messages** finds messages

**Speakers, films and the home server**
- [ ] WiiM through its Spoon, tried with the real speaker
- [ ] WiiM: `wiim ` lists both speakers with what they play; volume, source, preset, equaliser, repeat, output and sleep timer; Media Control shows the same rows
- [ ] **States**: a pick on WiiM Source changes the source of the speaker
- [ ] the media stack, with the real servers: the token of Plex is entered again, `plex.watch` works with `plex.address` as it is, and `watch ` and a series opens its next episode in the browser
- [ ] qBittorrent: switched on and with the address set, `qbittorrent ` shows the downloads and their speed changes; a pick pauses one and resumes it; Set API Key… when it asks for a sign-in
- [ ] Radarr and Sonarr: with an address set, `cmd+.` on an IMDb page opens the search with the title found

**The website**
- [ ] the launcher to try on the home page, in Safari: `cmd+k`, `cmd+p` and `cmd+r` work in it, and do not print or reload the page
- [ ] the same on a real phone: the keyboard does not cover the list
- [ ] the home page: does the shorter README still say enough, and are six moving pictures at once too many?
- [ ] Website: print All default keys on paper. It has to fit on one sheet and be easy to read.
- [ ] Website: try two or three recipes with your own files. Each has to do what its page says.
- [ ] after the next publication: `cmd+k` on the website finds a setting, and a copy button copies, in the owner's browser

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
