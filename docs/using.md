# Using the launcher

`alt+space` opens and closes it. Type a few letters and press return.

This page explains what needs a word. Every plugin, prefix and setting is in the [reference](reference.md).

The start page opens by itself once, on the very first start. It shows the permissions, the programs that are missing and the plugins you can switch on. "Welcome" opens it again. It needs macOS 26.

- [Start](#start): [Permissions](#permissions), [Programs](#programs), [Plugins that are off](#plugins-that-are-off)
- [The launcher](#the-launcher): [Lists and prefixes](#lists-and-prefixes), [Keys](#keys), [Actions](#actions), [Order of the rows](#order-of-the-rows), [States](#states)
- [Apps and windows](#apps-and-windows): [Apps](#apps), [Menu items of an app](#menu-items-of-an-app), [Windows](#windows), [Displays and keyboard layouts](#displays-and-keyboard-layouts)
- [Files and folders](#files-and-folders): [Files](#files), [The open document](#the-open-document), [New files and folders](#new-files-and-folders), [Downloads and screenshots](#downloads-and-screenshots), [Collect files, then act on all](#collect-files-then-act-on-all), [Pictures](#pictures), [PDFs](#pdfs), [Videos](#videos), [Go to a folder in an Open or Save dialog](#go-to-a-folder-in-an-open-or-save-dialog)
- [Text](#text): [Text and questions](#text-and-questions), [Emoji](#emoji), [Translating](#translating), [Rewriting a text](#rewriting-a-text), [Asking an AI](#asking-an-ai), [What you copied before](#what-you-copied-before), [Collecting quotes](#collecting-quotes), [Sending files, links and text](#sending-files-links-and-text)
- [Answers as you type](#answers-as-you-type): [Sums and dates](#sums-and-dates), [Units and currencies](#units-and-currencies), [Colours](#colours), [Papers by DOI](#papers-by-doi)
- [Calendar, notes and the web](#calendar-notes-and-the-web): [Calendar and reminders](#calendar-and-reminders), [Notes](#notes), [Obsidian](#obsidian), [Zotero](#zotero), [Browser](#browser), [Online accounts](#online-accounts)
- [The Mac and its tools](#the-mac-and-its-tools): [System commands](#system-commands), [Focus](#focus), [VPN](#vpn), [Docker](#docker), [Zellij](#zellij), [More commands](#more-commands)
- [With other Spoons](#with-other-spoons): [Voice](#voice), [Timers, text from the screen and more](#timers-text-from-the-screen-and-more), [WiiM speakers](#wiim-speakers), [Films and series](#films-and-series), [Effects](#effects), [More Spoons](#more-spoons)

## Start

### Permissions

macOS asks for most of these when a feature first needs them. It never asks for Full Disk Access: switch that on in System Settings, Privacy & Security.

- The control of other apps: their windows and menu items, the notifications on screen, and keys sent to an app. Its name depends on your macOS:
    - **System & App Protection Override** from macOS 27.3 on. There, "Accessibility" is a setting of its own for assistive technology, and the launcher does not need it. You can allow single apps only; the launcher then controls those and no others. What you allowed before 27.3 stays allowed.
    - **Device Control and Data Access** in macOS 27.0 to 27.2.
    - **Accessibility** in older versions.
- **Automation**, per app: the browser (tabs), Finder, Terminal, Notes, Calendar, and System Events (restart, shut down, log out, dark mode).
- **Full Disk Access**: only for the browser's bookmarks and history.
- **Data from other apps**: only for [what you copied before](#what-you-copied-before), which Maccy keeps.
- **Calendars** and **Reminders**: only for your events, and to list, add and complete reminders.
- For a Spoon: the **Microphone** (VoiceInput), **Screen Recording** (TextCapture), the **Local Network** (WiiM), and **Notifications** (Timers), which you give in Hammerspoon's settings. Without it a timer only plays its sound.

### Programs

Some plugins call a program, such as ripgrep or `gh`. While it is missing, their commands are at the end of the list and say what they need. Pick one to see how to install it.

### Plugins that are off

A few plugins that not many people need are switched off at first: IMDb, QR Code, Fortune, Apple's Language Model, Open and Save Dialogs, Todoist, Notion, Linear, Slack, VS Code Bridge and URL Handler. Switch one on in the start page ("Welcome") or in the settings window, under Plugins.

## The launcher

### Lists and prefixes

Without a prefix, the launcher searches apps, commands and more together. This is the first list. To open one list, type its name or a part of it and press return: `tabs` opens **Tabs**. On this page the names of lists are in bold. `?` shows [all lists](reference.md#lists).

Four prefixes open a list as you type: `>` the commands, `?` the help, `recent ` what you used last, and `context ` what is in front. The last two count with the space. The other lists have none, so that a search such as `color pick` stays a search. You can [give a list a prefix](configuration.md#a-prefix-of-your-own).

Escape goes back one step, and closes the launcher from the first list. In a panel of tiles without a search field, such as the media controls, backspace does the same.

Close the launcher without a pick and open it again within 90 seconds, and your text is still there. It is selected, so typing replaces it. If you close it from the actions of a row, it opens empty.

Arrow up in the empty field brings back the texts you picked something with, the latest first. "Clear Search History" forgets them.

An alias is a short text of your own, such as `ff` for Firefox. Type it, and that app or command is the first row. Set it in the settings window, on the page of the plugin: an app's is under Applications.

### Keys

These work while the launcher is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Context: actions for the page, selection, open document and window in front |
| `cmd+k` | Actions for the highlighted row |
| `tab` | Selects the row, to act on several |
| `shift+cmd+k` | Sends the text you typed to a command |
| `shift+return` | Runs the row and keeps the launcher open, to run it again |

All of them can be changed. See [Keys](configuration.md#keys).

### Actions

Everything the launcher can do is a command, such as Lock Screen. It is what Hammerspoon calls an action of a Spoon, and the actions of [other Spoons](configuration.md#other-spoons) are commands here. The actions of a row are the commands that fit it, such as Reveal in Finder for a file. Without a row, such a command takes what is in front, or asks.

`cmd+k` shows what can be done with the highlighted row: a file can be opened with another app, copied or shown in Finder; an app can be quit. "Set Keybinding…" gives a row its own key. With the Spoon [RichChooser](configuration.md#a-list-drawn-by-richchooser) 0.23 or newer, the actions open as a small panel beside the row. It has a search field of its own at the bottom, and escape goes back to the list. Otherwise the actions take the place of the list. What fits the kind of row comes first, and what fits any row last.

`tab` selects the row and goes on to the next, and `tab` on it again takes it out. A selected row has a ✓. You can type something else in between: what you selected stays until the launcher closes. Then `cmd+k` or return shows the actions that take all of them, such as Copy, Move to… and Compress for files, Quit for apps, or Close Tab for tabs. Nothing runs before you pick one. A question that takes several answers, such as which apps to quit, works the same way, and return gives it all you selected. For files from different lists and for later, there is the [collection](#collect-files-then-act-on-all).

`cmd+.` does the same as `cmd+k` for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud, or ask Claude, ChatGPT, Gemini or Perplexity about it.

`shift+cmd+k` starts with the text and finds the command after it. Type `berlin`, press the key, and a small panel opens: `Send “berlin” to…`. Search in it for what gets the text, such as Translate, a quicklink or “Brew: Install”, and press return. A command that needs something else too asks for it. One that cannot use the text, such as a volume of `berlin`, is not listed. Escape goes back to your text.

"Add to Favorites" keeps an app, a file, a command, a list, a page of System Settings and most other rows at the top of the first list, before you type. "Remove from Favorites" takes it out again. "Move Favorite Up" and "Move Favorite Down" change the order: the list stays open on the same row, and the new order is saved when you close the launcher.

"Configure Command" opens the settings window at a command, where it has its alias, its keys and its switch. "Configure Plugin", on a command or a list, opens the page of the plugin that brings it.

You can add [tasks of your own](configuration.md#your-own-tasks), which are first among the actions.

#### Links to commands

"Copy Link", on a command, copies an address that runs it, with its arguments when the row has some. A Stream Deck, Karabiner, a shortcut or a note can open it. "Create Apple Shortcut" makes a shortcut of Apple's Shortcuts with the same address; macOS signs it with your contact details, and Apple gets a copy. Both are there while the plugin URL Handler is [on](#plugins-that-are-off).

Links run only the commands in `urlhandler.commands`. For another command the launcher asks first, and adds it to that list when you say Yes. **Any web page can then open such an address with arguments of its own**, so allow no command that runs what its arguments say, such as `shell.run`.

With such a link, a command can run [on an event](events.md#commands-on-an-event), for example when a display is connected.

### Order of the rows

With nothing typed, what you used last is on top, after [the next event](#calendar-and-reminders) and your favorites. So Zoom In is there again when you want to zoom once more. The rows you did not use follow under "Other".

Typed text orders the rows by match. Among similar matches, what you used last comes first. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`. What a search finds, such as files by name, comes after the other rows and keeps the order of that search. Your picks do not change it.

You can [choose another order](configuration.md#search-and-ranking). `cmd+k` and Reset Ranking forgets the use of one row, and the command "Reset Ranking of Everything" that of all.

To run a row and keep nothing of it, press `cmd+k` and pick "Run without History". It is then not under "Recently used", and your text is not kept.

A row that you search under another name: press `cmd+k` on it and pick "Add Search Words…".

When nothing matches, the launcher offers commands that take your text, such as a web search. You can [choose which](configuration.md#aliases-favorites-and-fallbacks).

### States

**States** lists what can be switched on or set, such as Tailscale or the source of a WiiM speaker, and how it is now. A pick changes it, or asks for the value. The same list has the programs that the plugins need, and whether each is there.

A command can require a state: "Watch" can need Tailscale on and the speaker on HDMI. The launcher then sees to that first. When it does not work, the command does not run and you are told why. You say which command requires what in the [settings](configuration.md#what-a-command-requires).

## Apps and windows

### Apps

These commands take the app in front. `cmd+k` on an app that runs has them too.

- "Quit" and "Restart" let the app ask to save. Restart opens it again once it has quit. After 30 seconds without that it leaves the app as it is.
- "Force Quit" does not ask the app, so anything unsaved is lost.
- "Hide" hides its windows, and "Hide Others" those of all other apps.

Quit and Restart ask first, unless you switch `apps.confirmQuit` off. Force Quit always asks.

"Quit All Apps…" quits every app that has an icon in the Dock, and "Quit All but This…" all but the one you picked. Both always ask first. They leave Finder and Hammerspoon running, and each app can still ask to save.

### Menu items of an app

The menu items of an app are in the first list while that app is in front. To have one there always, press `cmd+k` on it and pick "Add to Favorites". It then works from any app, and starts its own app if that is not running. "Set Keybinding…" gives it a key.

For several items of an app, name the app in `settings.json`. The launcher then lists its File menu down to the first separator. It leaves out items that cannot be chosen from another app. `sections` takes more of the menu, `menus` names other menus, and `items` names single items of the File menu, or of the menus in `menus`. Items in a submenu are not found:

```json
"appmenus.apps": [
    { "app": "com.apple.finder" },
    { "app": "com.apple.TextEdit", "sections": 2 },
    { "app": "com.brave.Browser", "items": ["New Private Window with Tor", "Reopen Closed Tab"] }
]
```

The app has to run once after each reload before its items are there. A pick starts it again if it was closed.

#### Recent documents of an app

"Open Recent…" lists the documents that an app opened last. It is under `cmd+k` on an app that runs, also when it is not in front. On its own it takes the app in front.

The list is the one of the app's own File menu, "Open Recent". It is not there for:
- an app that does not run. macOS keeps such a list for many apps, but it lets no other app read it without Full Disk Access. Spotlight knows when a file was opened, but not with which app.
- an app without that submenu in its File menu, such as Finder, which has Recent Folders under Go.
- an app in a language other than English, German, French, Spanish, Italian, Portuguese or Dutch, as the submenu is found by its name.

### Windows

**Open Windows** lists the open windows, and a pick goes to one. "Window: Left Half" and its like move the window in front: halves, thirds, fourths (columns), sixths, corners, full height or width, full screen and the next screen. "Window: Move to Layout…" also has layouts of your own, each with its left edge, top edge, width and height as shares of the screen:

```json
"windows.layouts": [
    { "title": "Reading", "unit": [0.2, 0, 0.6, 1] },
    { "title": "Recording", "x": 100, "y": 50, "width": 1280, "height": 720 },
    { "title": "Side Column", "unit": [1, 0, 0, 1], "width": 420 }
]
```

- `x`, `y`, `width` and `height` are in points. `x` and `y` are counted from the top left corner of the screen, without the menu bar and the Dock.
- Each goes before its part of `unit`. Side Column is 420 points wide at the right edge: a window with a width or height in points moves back onto the screen when it does not fit.
- What is left out stays as the window has it: `{ "title": "Laptop Size", "width": 1280, "height": 800 }` changes the size only.

"Window: Restore" puts a window back where it was before the launcher last moved it. A second Restore undoes the first. The launcher remembers this until Hammerspoon 2 quits or reloads. It knows nothing of a move that you made with the mouse or another tool. When the display is no longer connected, the window stays and the launcher says so.

#### All windows at once

"Window: Save Arrangement…" asks for a name and saves where the windows on your screens are now. The arrangement is then in the first list under its name, and a pick puts the windows back. "Delete Arrangement…" is among its actions (`cmd+k`). A key can name one:

```json
{ "key": "ctrl+alt+1", "global": true, "command": "windows.restoreArrangement", "args": { "arrangement": "Desk" } }
```

- Saved are the windows you can see on the desktops in front. Minimised windows, those on other desktops and those in full screen are not.
- An app that is not open stays closed, and no window is opened. The launcher names the app, and puts the other windows back.
- A window of a display that is not connected stays where it is, and the launcher names the display. On a display with another resolution, place and size are scaled.
- Of several windows of one app, each gets its own place while it stays open. After that, the title decides, and then the order, front to back. Windows that are left over stay where they are.
- A window that is minimised now comes out of the Dock. A window on another desktop gets its place there, as Hammerspoon 2 cannot move it to this one. Which window lies on top does not change.

The arrangements are in `arrangements.json` in your folder, with the titles of the windows.

#### Another tool moves the windows

`windows.provider` lets Rectangle, yabai, AeroSpace or Raycast move the windows. If the tool does not have a move, the launcher says so. None of them has your own layouts or puts an arrangement back. Restore is then the one of Rectangle or Raycast; yabai and AeroSpace have none.

### Displays and keyboard layouts

**Displays** lists the connected displays. Pick one to change its resolution or brightness, or to make it the main display. A new resolution goes back after 15 seconds unless you pick "Keep". macOS cannot change the brightness of most external displays; with [BetterDisplay](https://betterdisplay.pro) and its command line tool the launcher can.

"Change Keyboard Layout…" and "Next Keyboard Layout" switch between the layouts that are switched on in System Settings, Keyboard.

## Files and folders

### Files

`cmd+p` finds files by name. `notes.md:12` opens the file in your editor at line 12. A path that starts with `/` or `~/` shows what is in that folder, in the first list too.

**Folders** finds folders only, by name or by a path. The folder with that very name comes first, and one near your home folder before one deep down.

"Show Newest in Folder" lists what is in a folder by date: what was changed last comes first. It takes the folder in front in Finder, and it is under `cmd+k` on any folder. To see every typed path in this order, set `"files.folderOrder": "date"`.

These work on the files selected in Finder, and with `cmd+k` on any file:
- "Quick Look" shows a file without opening it.
- "Rename…" takes the new name. A name without an ending keeps the old ending. It never replaces another file.
- "Compress" makes a zip file beside the files. Several files become `Archive.zip`.

### The open document

`cmd+.` also lists the file that is open in the window in front, such as a PDF in Preview. All actions of a file work on it, without a way through Finder: copy its path, show it in Finder, send it, or open it with another app.

"Copy Path", "Copy", "Reveal in Finder", "Quick Look", "Open in Editor", "Open in Terminal" and "Open With…" take it by themselves, also on [a key of their own](configuration.md#keys). In Finder they take what is selected there. To take another file, find it with `cmd+p` and press `cmd+k`. "Rename…", "Move to…" and "Compress" take the open document only from `cmd+.`.

The app has to tell macOS which file it shows, and not every app does. Nothing is listed for such an app, for a new document that is not saved, for a web page, and for the folder of a terminal.

### New files and folders

**New** lists all that makes something new: a file, a folder, a note, a task, a reminder, a browser tab, and what your other plugins have. `new folder` finds one from the first list too.

- "New Folder…" makes a folder where Finder's front window is, or in a folder that you pick, and shows it.
- "New File…" makes an empty file there and opens it. The ending that you type decides its kind: `notes.txt`, `page.html`. A file without an ending opens as text. An empty file is no Word or Pages document: use a template for those.
- "New File from Template…" copies a file that you prepared, such as a letter. Each template is also a row of **New**. If you type no ending, the file gets that of the template.

None of them replaces a file that is there.

For your first template, run "Open Templates Folder" and put a file into the folder that opens. Any kind of file works. In a text, [placeholders](configuration.md#placeholders) such as `${date}` and `${input:Name of the client}` are filled in. A Word document is copied as it is.

The settings `files.templatesFolder` and `files.afterNew` change [where the templates are and what happens with a new file](configuration.md#new-files).

### Downloads and screenshots

**Downloads** lists what came into your Downloads folder, the latest first, 25 at most (`files.recentLimit`). "Open Latest Download" opens the first of them. With `cmd+k` on any file, Copy puts the file itself on the clipboard, and Move to… moves it into a folder that you name.

**Screenshots** lists your screenshots, the latest first, with the same actions. With RichChooser 0.24 or newer it is a grid of pictures. "Paste Latest Screenshot" pastes the newest one into the app in front, as a file that you copied in Finder. It then stays on the clipboard.
- The folder is the one that macOS saves screenshots in: press `shift+cmd+5`, then Options. Only screenshots that are still in that folder count.
- While the small preview is in the corner of the screen, macOS has not saved the file yet, and the screenshot before it is pasted. To avoid the wait, switch "Show Floating Thumbnail" off in the same Options.
- An app that takes no files pastes the name of the file, or nothing.

### Collect files, then act on all

"Add to Collection" is under `cmd+k` on any file or folder, and the list stays open for the next one. In Finder it takes what is selected. **Collection** shows what you collected, from as many folders as you like.

- Pick "All 3 Items" and then an action, such as Copy, Compress, Move to…, Send by Email or Make Smaller. It runs on all of them, as on a selection of several files in Finder. An action that is for one file, such as Open in Terminal, takes the first. Compress takes files of one folder only.
- "Remove from Collection" takes one out, and "Clear Collection" all. The files stay where they are.
- A file that was moved or deleted leaves the collection. So after Move to… it is empty.
- The collection is in memory only. It stays when your settings change, and is gone when Hammerspoon reloads.

### Pictures

"Resize Image…", "Convert Image…" and "Rotate Image…" change the pictures selected in Finder. They are also under `cmd+k` on a picture. The result is a new file beside the original, such as `photo 1280px.jpg`. No file is ever replaced.

- The size is that of the longer side in pixels. Pick one, or type a number. A smaller picture is made larger.
- A picture becomes PNG, JPEG, HEIC or TIFF. macOS can read WebP but not write it, so convert such a picture before you resize or rotate it.
- One key can make a picture smaller and send the new one: see [Keys](configuration.md#keys).

### PDFs

These work on the PDFs selected in Finder, and with `cmd+k` on a PDF. The result is new and beside the original, which stays as it is. No file is ever replaced.

- "Split into Pages" makes a folder, such as `report pages`, with a PDF for each page.
- "Extract Text" makes a text file, `report.txt`. A scan is only a picture and has no text, and then no file is made.
- "Make Smaller" makes `report small.pdf` and says both sizes.

What to expect of Make Smaller:
- It helps most with scans and photos in a high resolution. In tests, an A4-size scan page with 300 dots per inch became a quarter of its size, and one with 600 a twentieth. macOS's filter Reduce File Size draws the pictures anew with 144 dots per inch. That is good on a screen and soft on paper, so keep the original for printing.
- A PDF of text gets a little smaller, about a tenth, and looks the same. Only qpdf packs it anew.
- Pictures with a low resolution do not get smaller. When nothing helps, it says so and makes no file.
- A protected PDF keeps its protection, so its pictures stay as they are. One that needs a password to open cannot be read.

Split and Make Smaller need [qpdf](https://qpdf.readthedocs.io): `brew install qpdf`. Extract Text needs pdftotext: `brew install poppler`.

### Videos

"Download Video" saves the video of the page in front, and "Download Audio of Video" only its sound. They are also under `cmd+k` on a tab or an address. [yt-dlp](https://github.com/yt-dlp/yt-dlp) does it in your [terminal](reference.md#terminal), where you see its progress, and `ctrl+c` stops it. It needs ffmpeg too: `brew install yt-dlp ffmpeg`.

- The file goes to `ytdlp.folder`, your Downloads at first. A sound is an M4A, or what `ytdlp.audioFormat` says.
- Of a playlist, it takes only the video on the page.
- Many sites change often. When a download stops working, run `brew upgrade yt-dlp`.
- Download only what you may.

#### Change a video

"Make GIF…" and "Make Smaller…" work on the videos selected in Finder, and with `cmd+k` on a video. They need [ffmpeg](https://ffmpeg.org): `brew install ffmpeg`. The result is a new file beside the original. No file is ever replaced.

- "Make GIF…" makes `clip.gif`. The size is that of the longer side in pixels. Pick one, or type a number. A smaller video is not made larger. A GIF has no sound and is large for its length, so it suits clips of some seconds.
- "Make Smaller…" makes `clip small.mp4` and says both sizes. It plays in every browser and on phones and televisions. 1080p, 720p and 480p limit the shorter side, and Same Size keeps the picture as large as it is. When the file does not get smaller, it says so and makes none.
- A long video takes minutes. An alert says that the work started, and another that it is done or failed. You can use the launcher meanwhile. To stop it, end `ffmpeg` in the list **Processes**.

[Settings](reference.md#video) change the sizes and the frame rate of a GIF.

### Go to a folder in an Open or Save dialog

Experimental, and off at first: switch on the plugin Open and Save Dialogs, or set `"filedialog.enabled": true`.

With such a dialog in front, open the launcher, find a folder, press `cmd+k` and pick "Go to Folder in Dialog…". The launcher opens macOS's own field for a folder (`shift+cmd+G`), types the path and presses return. It presses return only when that field holds your folder. Otherwise it stops and says so, and nothing is opened or saved. An app with a dialog of its own, not that of macOS, does not work.

## Text

### Text and questions

- "Format JSON", "Minify JSON" and "Change Case…" change the selected text in its place. Without a selection they take the text that you copied, and copy the result. The two for JSON need `jq`: `brew install jq`.
- To correct or shorten a text, see [Rewriting a text](#rewriting-a-text).
- "Encode or Decode…" does the same for Base64 and for text in a web address. It shows each result before you pick.
- "Copy Hash…" copies the SHA-256, SHA-512, SHA-1 or MD5 of the selected text, or of the file selected in Finder. "Paste UUID" pastes a new one.
- "Count Words" shows the words, characters and lines of the selected text, or of the text that you copied.
- "Generate Password" copies a new password of 20 characters. It is not shown. It is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. `text.passwordLength` and `text.passwordSigns` change what it is made of.
- "Paste as Plain Text" pastes what you copied without its formatting. "Paste as Markdown" keeps headings, links and lists as Markdown. It needs [pandoc](https://pandoc.org): `brew install pandoc`. After both, the clipboard holds the pasted form.
- "Insert Snippet…" pastes a text of your own, with today's date, the clipboard or your answer filled in. You write them in [files like VS Code's](configuration.md#snippets), and each is also a row in the launcher. To have a text appear while you type, such as your name for `;sig`, load the Spoon [Snippets](https://github.com/treyg/hs2-spoons). Its snippets are then in the launcher too.
- "Read Aloud" reads the selected text, and "Look Up" shows it in the dictionary.

### Emoji

**Emoji** shows all emoji, as a grid with the Spoon [RichChooser](configuration.md#a-list-drawn-by-richchooser) 0.24 or newer. Type a name or what you mean, such as `lol`, `congrats` or `switzerland`. Return pastes the emoji into the app in front, and `cmd+k` has Copy Emoji. Those you used last come first.

- macOS brings the names and the words, in English. A new emoji is there once your macOS has it.
- The emoji have no other skin tones here. For those, and for other characters, open macOS's own window with "Emoji & Symbols".

### Translating

- Type a text and its language, such as `good morning in german` or `guten Morgen auf Englisch`. When you stop typing, the translation is a row. Pick it to copy it. The name of the language has to be the last word. A text that starts with a number is left to [units and dates](#units-and-currencies).
- "Translate" translates the selected text into the first of your languages, `translate.languages`, and a text in that language into the next. "Translate Into…" asks which of these languages it is. The result is shown and copied; the selected text stays.

macOS translates on this Mac. Download the languages first: System Settings, General, Language & Region, Translation Languages.

### Rewriting a text

Select a text in any app and pick "Fix Spelling and Grammar", "Improve Writing" or "Make Shorter". The answer replaces the selection after one to six seconds. Apple's language model on this Mac writes it, and no text leaves the Mac. The language of the text stays. You can add [your own](configuration.md#rewriting-a-text).

- Undo in the app (`cmd+z`) brings the old text back. The new one stays on the clipboard.
- Read the result. The model overlooks mistakes, above all in German, and "Improve Writing" and "Make Shorter" can change the meaning. A text that gives orders, such as "answer only with…", can mislead it.
- A text can have 2,000 characters, as the model loses sentences of a longer one.
- Nothing changes, and the launcher says so, when the answer is empty, when a correction has lost or gained a part, and when nothing is selected. A password field counts as nothing selected.
- When you select something else before the answer is there, the answer is copied and not pasted.

It needs macOS 27 with Apple Intelligence. Accept the model's terms once with `sudo fm license`. On a Mac without it, "Rewrite Selected Text…" says what is missing, and the others are not shown.

### Asking an AI

"AI: Ask" asks for a question and passes it on. "Ask about Selected Text…" asks about the selected text, with one of the questions on a list or your own. Typed text that finds nothing can go to an AI too. Both ask Claude, until you [choose another service](configuration.md#questions-for-an-ai-app) or change the list of questions. "Claude: Ask", "ChatGPT: Ask", "Gemini: Ask" and "Perplexity: Ask" each ask that one.

- **Claude** opens in its app with the question filled in, and you send it. Without the app, or with `"claude.openIn": "terminal"`, Claude Code answers in your terminal. **Claude Sessions** lists the sessions of Claude Code that run.
- **ChatGPT** and **Perplexity** open in the browser. The question is part of the address, so the browser's history keeps it, and the page decides whether it waits for you to send it. A question too long for an address is copied, and you paste it.
- **Gemini** takes no question in its address: the question is copied, and you paste it into the page.

### What you copied before

**Clipboard** lists what the app [Maccy](https://maccy.app) keeps of your clipboard: texts, links, files and pictures, the latest first. Pinned copies say so. Type words of a text to find it. The words of a picture are found too, if Maccy recognised them.

- Return pastes the copy into the app in front, a text with its formatting. The copy is then on the clipboard.
- `cmd+k` has Copy, and what fits a link, a file or a text, such as Open in Browser or Translate. A text of more than 10,000 characters has only Paste and Copy.
- "Clipboard History" opens Maccy's own window, where you pin and delete copies.

It lists the 200 latest copies and all pinned ones. `maccy.limit` changes the number. The first 2,000 characters of a text are searched.

**What is private.** Maccy does the keeping, and the launcher only reads. It writes nothing to Maccy's history and remembers nothing of it: not what you picked, not what you typed to find it. Only if you close it without a pick, your text is there again for 90 seconds, as in every list. What Maccy is told to ignore is not in its history, so it is not in this list either. Maccy leaves out what password managers mark as private. A password that you copied from elsewhere is in both, until you delete it in Maccy.

The copies are not in the first list. `maccy.showInFirstList` puts the ones that match there, once you typed three letters. An old password can then appear while you look for something else.

**The permission.** Maccy's history is in a folder that macOS protects. When you open the list for the first time, macOS asks whether Hammerspoon 2 may access data from other apps. Without your yes the list says that it may not read the history. macOS can ask again after Hammerspoon 2 was quit. Full Disk Access also allows it, but gives Hammerspoon far more than this list needs.

### Collecting quotes

"Append to Clipboard" adds the selected text to the text that you copied, so several quotes from a paper can be pasted at once. Copy the first one with `cmd+c`, then select the next and append it, and so on. To start afresh, copy with `cmd+c` again. Give it [a key](configuration.md#append-to-the-clipboard), and it works without the launcher.

- A blank line stands between two texts. `selection.appendSeparator` changes that.
- The result is plain text: the formatting of the first copy is gone.
- It changes nothing, and says why, when nothing is selected, when you copied files or a picture, and when the copy is a private one of a password manager. A selection can have 50,000 characters.
- Some apps do not tell macOS what is selected. There it says "No text selected".
- A clipboard history such as Maccy keeps every step: the first quote, the first two, and so on.

### Sending files, links and text

- "Send with AirDrop" sends the files selected in Finder, the selected text, or the page in front. A selection of more than 50,000 characters is too long: you read so, and nothing is sent. It is also under `cmd+k` on a file, a tab or a link. macOS's window opens and you pick the device there. Text arrives as a small file.
- "Send by Email" opens a new message with the same: the selected files as attachments, the text or the address.
- "Show QR Code" shows a text or a link to scan with the camera. Its plugin, QR Code, is off at first.
- "Show in Large Type" shows the selected text in letters as large as the screen allows, and "Show … in Large Type" asks for a text. A click or escape takes it away.

## Answers as you type

### Sums and dates

Type a sum in the first list, and the result is a row. Pick it to copy it. Percentages work as on a pocket calculator: `20% of 80` is 16, `80 + 20%` is 96 and `80 - 20%` is 64. After plus and minus, the percentage is of all that stands before it, so `50 + 30 + 20%` is 96. It has to be at the end of the sum.

Questions about dates are answered in the same way. Type the whole phrase; capitals do not matter.

| Type | Answer |
| --- | --- |
| `today + 30 days`, `1 march 2027 - 2 weeks`, `now + 90 min` | The date, or the date and time. Days, weeks, months and years, also several: `today + 1 month - 3 days` |
| `days until 24 december`, `days since 2026-05-01`, `weeks until friday`, `2027-03-01 - 2027-01-01` | How many days or weeks |
| `time in tokyo`, `15:30 in new york`, `9am new york in zurich` | The time there now, your time there, and the time of one city in another |
| `week number`, `week of 1 march`, `cw 12`, `kw 12 2028` | The calendar week (ISO 8601), or the days of a week |
| `unix`, `unix 2027-01-01 12:00`, `unix 1700000000` | The Unix time of now or of a date, and the date of a Unix time in seconds or milliseconds |

- A date is `today`, `tomorrow`, `yesterday`, a weekday (the next one), `2027-03-01`, `1.3.2027`, `1 march` or `march 1 2027`. `3/1/2027` is a sum, as it is read differently in each country.
- A place is a large city, or a zone as in `europe/zurich`. Short names with one meaning work too, such as `utc`, `cet` and `est`. `est` and `pst` are the time in New York and Los Angeles, also in summer.

### Units and currencies

Type `5 miles to km` or `20 usd to chf`, and the result is a row. It needs Qalculate: `brew install libqalculate`. "Update Exchange Rates" gets the rates of today.

### Colours

Type a colour in the first list, and its other formats are rows: HEX, RGB, HSL and OKLCH. Each row shows the colour. Pick one to copy it.

- A colour is written as in CSS: `#ff8800`, `#f80`, `rgb(255, 136, 0)` or `hsl(32, 100%, 50%)`, also with transparency, as `#ff880080` or `rgb(255 136 0 / 50%)`. `ff8800` and `#123` are no colours, as they can be a word and the number of an issue.
- `#777777 on #ffffff` gives the contrast of the two by WCAG, and the level it reaches for text: AA or AAA.
- **Colours** with nothing typed takes the colour that you copied, for example with the Spoon [ColorPicker](https://github.com/treyg/hs2-spoons), which picks one from the screen.

### Papers by DOI

Type or paste a DOI or an arXiv number in the first list, and the paper is a row. Return opens its page. `cmd+k` has the rest:

- "Copy BibTeX" copies its entry for LaTeX.
- "Copy Reference" copies it as a formatted reference, in the style of `zotero.style`.
- "Open PDF on arXiv", for a paper of arXiv.
- "Find in Zotero" shows it in your library. A paper that is there already also has its own row, with its title.

**Papers** with nothing typed lists the paper that you selected, else the one of the page in front, else the one you copied. So do the commands, such as "Paper: Copy BibTeX", so you can give one a key. They are also under `cmd+k` on a tab, a link and a text that names one paper, for example the selected text in `context `. In a longer text a DOI is found too, such as at the end of a reference. **Papers** also says when the paper is not in your Zotero library.

| What is read | Example |
| --- | --- |
| A DOI | `10.1257/aer.20181169`, `doi:10.1257/aer.20181169`, `https://doi.org/10.1257/aer.20181169` |
| An arXiv number | `2301.01234`, `arXiv:2301.01234v2`, `math/0301234`, `https://arxiv.org/abs/2301.01234` |
| The address of a publisher with the DOI in it, in **Papers** and under `cmd+k` | `https://www.aeaweb.org/articles?id=10.1257/aer.20181169` |

- Many publishers have no DOI in their addresses, such as ScienceDirect, JSTOR and Nature. Select or copy the DOI on the page.
- The first list takes only what is clearly a paper. `10.5000/2` is a sum there, and a number such as `1012.5000` is a number. In **Papers**, or with `doi:` or `arxiv:` before it, each is read as a paper.
- To add a paper to Zotero, open its page and save it with the Zotero Connector of your browser.

**What is sent.** Nothing while you type, except the question to Zotero on this Mac. "Copy BibTeX" and "Copy Reference" send the DOI to doi.org, which passes the request on to the service where the DOI is registered: Crossref for most journals, DataCite for arXiv. As with every website, they see your IP address. The request has no name, no email address and no account. Opening a page or a PDF is a visit in your browser.

**What comes back.** The entry and the reference are as the publisher registered them, so check names, capitals and the key. The entry is always that of the newest version of an arXiv paper. DataCite uses APA for a style that it does not know, and does not say so. You are told when a DOI is not known, when there is no BibTeX for it and when there is no connection.

## Calendar, notes and the web

### Calendar and reminders

- **Calendar** lists what is left of today and tomorrow. A pick joins the video call, or shows the event in Calendar.
- An event that runs or starts in the next 15 minutes is the first row of the empty launcher. Return joins its video call, or shows it in Calendar. `"calendar.showNext": false` leaves it out. An event that was just added can come a moment after the list. With `quickOpen.compact` it is there once you press arrow down.
- "Join Next Meeting" opens the call whose start is nearest, up to 15 minutes ahead. It knows Zoom, Teams, Google Meet, Webex, Whereby, Jitsi and FaceTime links.
- "New Event…" makes an event from one line: `Lunch with Anna tomorrow 12:30`, `Meeting 14 March 10:00-11:30`, or `Move 28 March` for a whole day. See [A new event](#a-new-event).
- "Copy When I Am Free" copies your free times of the next days as text for an email. See [When you are free](#when-you-are-free).
- **Reminders** lists the reminders that are not completed: what is overdue first, then today, later and those without a date. A pick, or `cmd+k`, shows "Complete Reminder", so that return alone completes nothing. To undo it, use the Reminders app.
- "Add Reminder" asks for a text and adds a reminder. A time at the end sets when: `in 20 min`, `at 15:30`, `tomorrow`, `tomorrow at 9`.

#### A new event

"New Event…" opens the field. It is the list **Event**. Type a title, and the day and the time at the end. The row shows the title, the day and the time as the launcher understood them. Look at it before you pick it: a pick opens the event in your calendar app, which asks for the calendar and saves it. The launcher itself adds nothing, and needs no permission for this.

- A day is written as in [dates](#sums-and-dates). Without a year it is the next one, and a weekday is the next one after today.
- A time is `12:30`, `3pm`, `at 9`, `10:00-11:30`, `from 9 to 11` or `1-3pm`. Without an end, the event takes one hour. An end before the start is on the next day.
- A time without a day is today. When it is over, the launcher asks for the day.
- What is not clear, such as `next friday`, `every monday` or `fri`, makes no event. The row says which word it is.

#### When you are free

"Copy When I Am Free" looks at the next seven days and copies the free times within your working hours, as in `Mon 4 January: 09:00–10:30, 13:00–17:00`. The days and times are written as your Mac writes them, in its time zone. The text has times only, and nothing about your events. Today starts at the next quarter of an hour. A day without a free time is left out.

- The [settings](configuration.md#when-you-are-free) have your working hours, your working days, how many days are looked at, and the shortest time worth naming.
- Every event takes its time, also a tentative one, unless its calendar shows it as free. Events of all your calendars count, also those shared with you.
- An event of a whole day takes the day only when its calendar shows it as busy or away. Birthdays and holidays mostly do not.
- Canceled events are left out. Hammerspoon does not tell what you answered to an invitation: one that you declined, and that is still in your calendar, takes its time unless it is shown as free.

### Notes

- **Notes** finds a note of Apple's Notes app by its title, the one changed last first. A pick opens it. The launcher asks Notes for the titles only, never for the text of a note. A locked note stays locked, and Notes asks for its password.
- "New Note" asks for a text, makes a new note and shows it. "New Note from Selected Text" does the same with the selected text. The first line is the title.

Notes has to run for this, so macOS starts it when you open the list. macOS asks once whether Hammerspoon 2 may control it.

### Obsidian

**Obsidian Notes** finds the notes of all your vaults by name, the one changed last first. Return opens the note in Obsidian. `cmd+k` has the actions of a file too, such as Reveal in Finder. A note that you find in another list has "Open in Obsidian" there.

- "New Note" and a name makes a note in the folder that Obsidian has for new notes.
- "Open Daily Note" opens the note of today, or makes it.
- "Append to Daily Note" asks for a text, adds it to the end of the daily note, and shows the note.

These three use the vault that you opened last. `obsidian.vault` names another one. For the daily note, Obsidian's core plugin Daily notes has to be on.

### Zotero

**Zotero Library** shows the latest items of your library. Type a title, an author, a year or a citation key to search all of it. Return shows the item in Zotero. `cmd+k` opens its PDF, or copies its citation key, DOI, link or reference. `zotero.style` sets the style of the reference, `apa` at first.

Zotero has to run, and has to allow it: Settings, Advanced, "Allow other applications on this computer to communicate with Zotero". The launcher only reads your library. Group libraries are not searched.

### Browser

- **Tabs** lists the open tabs of Safari and the Chromium browsers, and a pick goes to one.
- **Bookmarks** and **History** find the pages of Chromium browsers. Hammerspoon needs [Full Disk Access](#permissions) for them.
- A web address that you type in the first list is a row, and so is a web search for your text.
- "Copy URL" and "Copy as Markdown Link" take the page in front, or a tab under `cmd+k`.

New Tab, New Window and New Private Window work from any app. They use the browser in front, or else your default browser, for Safari and Chromium browsers. In Safari, New Private Window is found by its English name in the menu.

"Search Google Scholar" asks for a text and searches for it. GitHub, npm, MDN and Stack Overflow have a search too, and you can [change these links or add your own](configuration.md#links). A link can go to its tab when the page is open already, or open in an app that you choose.

### Online accounts

These plugins are off at first. Switch one on in the settings window, make a token on the service's own page, and enter it with "Set Token…". It is kept in the [Keychain](configuration.md#keys-and-tokens).

#### Todoist

The token is in Todoist's settings, under [Integrations](https://app.todoist.com/app/settings/integrations).

- **Todoist** lists what is overdue and what is due today, with its project. Pick a task to open it, or press `cmd+k` and pick Complete. A task that repeats goes to its next date.
- "Todoist: Add Task…" takes a text as Todoist's own quick add does: `Pay the rent tomorrow #Home p1`.
- `"todoist.openIn": "app"` opens tasks in Todoist's app.

#### Notion

Make a connection at [app.notion.com/developers/connections](https://app.notion.com/developers/connections), with "API token" as its authentication method. Its token is on the tab Configuration. Then choose under "Content access" which pages it may see: it finds no others. Only an owner of the workspace can make a connection.

- **Notion** with a text finds pages and databases by title. Without a text it lists what was edited last. Pick one to open it.
- A new page takes a while until Notion's search finds it.
- `"notion.openIn": "app"` opens pages in Notion's app. Notion does not document the addresses for this, so it could stop working.
- The launcher changes nothing in Notion.

#### Linear

Make a personal API key in Linear's settings, under [Security & Access](https://linear.app/settings/account/security). The permission "Read" is enough. If you cannot make one, an admin of the workspace has to allow keys of members.

- **Linear** lists the open issues that are assigned to you. A text searches all issues. Pick one to open it. `cmd+k` copies its ID, its link or its branch name.
- "Linear: New Issue…" opens Linear's own page with your title.
- The launcher changes nothing in Linear.

#### Slack

Slack gives a token only to an app, so you make a small one for yourself:

1. Open [this page of Slack](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22Command%20Layer%22%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22user%22%3A%5B%22channels%3Aread%22%2C%22groups%3Aread%22%2C%22users%3Aread%22%2C%22search%3Aread%22%5D%7D%7D%7D). The name and the permissions are filled in. Pick your workspace and create the app.
2. Pick "Install to Workspace" and allow it. Some workspaces ask an admin first.
3. Copy the "User OAuth Token" under "OAuth & Permissions". It begins with `xoxp-`.

- **Slack** lists your channels and the people of the workspace. A pick opens it in Slack's app. The list is read again after an hour.
- **Slack Messages** finds messages, the latest first. It takes Slack's own words too, such as `from:@kim` and `in:#general`. Slack calls this way of searching old, so it could stop working.
- The launcher only reads, and sends no message.

## The Mac and its tools

### System commands

Lock Screen, Sleep, Sleep Displays, Start Screen Saver, Restart…, Shut Down…, Log Out…, Empty Trash…, Toggle Dark Mode, Toggle Hidden Files, Toggle Stage Manager and Start Dictation are commands. The four with dots ask first.

Toggle Hidden Files shows or hides the files in Finder whose names start with a dot. Finder has to start again for it, so its windows close. While Finder is busy, such as with a copy, it does not quit and nothing changes.

"Set Volume to…" asks for a number from 0 to 100. macOS cannot change the volume of some devices, such as many external displays. A key can name the number: `{ "key": "ctrl+alt+0", "global": true, "command": "audio.setVolume", "args": { "percent": 30 } }`.

"Dismiss Notifications" closes the notifications on screen. Of a stack it clears all, and if Notification Centre is open, those in it too. It presses only their Close or Clear All, never another button such as Reply. It needs the permission to control other apps.

"Eject…" lists the disks, sticks, disk images and network shares, and ejects the one you pick. When a disk cannot go, the alert says what macOS answers.

Start Dictation picks the item of that name in the Edit menu of the app in front. An app without it cannot take dictation this way.

**Ports** lists the ports that your programs listen on. Pick one to quit its program or to open it in the browser.

"Copy Local IP Address" copies the address of this Mac in your own network. "Copy Public IP Address" copies the one that websites see. For that it asks [ipify](https://www.ipify.org), and only when you pick it. `myip.service` names another website.

### Focus

macOS lets no other program switch a Focus, but a shortcut of yours in Apple's **Shortcuts** can. "Start Focus…" runs it, and tells it when the Focus ends. Make one shortcut for each Focus:

1. Open Shortcuts and press `+`. Name the shortcut `Focus` and a word of yours, such as `Focus Work`.
2. Add the action **Set Focus**. Choose the Focus, and change it from Off to **On**.
3. Change "until Turned Off" to until **Time**. Control-click the time, and choose Insert Variable, then **Shortcut Input**.
4. Run it once with "Start Focus…", and allow what macOS asks.

"Start Focus…" lists the shortcuts whose names start with `Focus`, and asks for how long: `45` is minutes, and `2h`, `1h 30m` and `1:30` work too. A key can name both:

```json
{ "key": "ctrl+alt+w", "global": true, "command": "shortcuts.startFocus", "args": { "focus": "Work", "length": 60 } }
```

To end a Focus early, make a shortcut "End Focus Work" with the action Set Focus and **Off**. It needs no input, and neither does one that leaves the Focus on until you turn it off. Every shortcut is in the first list under its name. For a key, take `cmd+k`, "Set Keybinding…".

By voice, say "start focus", then pick. To say the name of a shortcut, such as "shortcut end focus work", add `"shortcut": "shortcuts"` to `voice.lists`, beside [the words that are there](#voice).

### VPN

**VPN Connections** lists the VPN connections of this Mac, with the connected ones first. Pick one to connect it, or to disconnect it when it is connected. The launcher then waits and tells you what came of it.

| Connection | In the list |
| --- | --- |
| L2TP and Cisco IPSec, made in System Settings | yes |
| Of an app, such as Proton VPN | yes, but the app decides whether another program can connect it |
| IKEv2, made in System Settings | no: macOS's tool `scutil` does not know it. Use System Settings > VPN |
| Tailscale | no: it has [a plugin of its own](reference.md#tailscale). It is here only when that plugin is off or the command `tailscale` is missing |

If a connection of an app does not connect, connect it in the app: `cmd+k` has Open Its App. Proton VPN describes no way for other programs to connect it. An app can also connect again by itself after you disconnect. Turn that off in the app.

### Docker

**Docker Containers** lists your containers, the running ones first. Pick one to start, stop or restart it, to read its logs or to open a shell in it. The logs and the shell open in your [terminal](reference.md#terminal). One with a published port can also be opened in the browser. Remove asks first, and is there only for a stopped container.

It works with OrbStack, Docker Desktop and any other app that brings the `docker` command. That app has to run.

### Zellij

**Zellij Sessions** lists your sessions of [Zellij](https://zellij.dev), with the running ones first and the newest of them on top. The second line says whether a terminal shows the session (Attached) or not (Detached). An exited session has ended, but Zellij can bring it back.

- Pick a session to go to it. If a pane of WezTerm shows it, the launcher goes to that pane. Otherwise it attaches in your [terminal](reference.md#terminal).
- "New Session…" asks for a name. It is in the list **New** too.
- `cmd+k` has Kill Session for a running one and Delete Session for an exited one. Both ask first. What runs in a session ends when you kill it, and a deleted session cannot be brought back.

Zellij itself cannot bring back an exited session whose name starts with a dash.

### More commands

These need no explanation. The [reference](reference.md) has all of them.

| For | What there is |
| --- | --- |
| The Mac | **Keep Awake** keeps it awake, **Bluetooth** connects devices, **Spaces** goes to a desktop, **System Settings** opens a page of System Settings. "Set Output Device…", "Set Input Device…" and "Toggle Microphone Mute" for sound, "Media: Show Controls" for music, "Emoji & Symbols", and the commands of Screenshot |
| Lists | **App Menus** for the menu items of the app in front, **Shortcuts** for Apple's Shortcuts, **Projects** and **zoxide** for folders, **Icons** for the icons of the launcher |
| Git | Pull, Push, Stash, Checkout to… and more, and lazygit. **Your Repositories**, **Your Pull Requests** and **Your Issues** for GitHub |
| Programs | Homebrew ("Brew: Install"), uv (**uv**), SSH, tldr (**tldr**), DuckDB, and the commands and tasks of VS Code |
| Text in files | "Search In…" searches the files of a folder with ripgrep |
| Again | "Run Last Command Again" and "Run Recent Command…" |

## With other Spoons

### Voice

Say a command instead of typing it. This is an experiment. The Spoon [VoiceInput](https://github.com/saemeon/Spoons2#voiceinput) listens: [load it](configuration.md#other-spoons) in your `init.js` first. It needs macOS 26 and Apple's command line tools (`xcode-select --install`). Your voice stays on this Mac. The key is `ctrl+alt+v`, in every app. Change it, and everything else about voice, in the settings window under **Voice**, which is there once the Spoon is loaded.

Tap the key and speak: it sends when you stop. Or hold it, speak and let go. Escape stops it. The first time it builds a small program, which takes some seconds, and macOS asks for the microphone.

| You say | What happens |
| --- | --- |
| "dark mode", "open Safari, please" | The command or app with that name runs. |
| "project wiki", "open the wiki project" | The project wiki opens. The word says which list is meant, first or last. |
| "Reddit tab", "music folder", "Notes app" | The same for an open tab, a folder zoxide knows, and an app. |
| "close Spotify", "hide Safari" | The command for the app that you named. Quit asks first. |
| "put this window on the left" | Window: Left Half runs. "It" and "this" are the window in front. |
| "open Safari and continue" | Safari opens, and it listens for the next command. |
| "watch House" | A command with a prefix gets the rest, here the one of Plex. `voice.prefixes` lists the prefixes that you can say. |

When several rows of that list fit, they are shown. `voice.lists` has these words, each with its list, so you can add one: `"bookmark": "browser.bookmarks"`. It replaces the shipped words, so keep those you use.

A word that is heard wrongly again and again becomes a search word of the right command or app: `cmd+k`, "Add Search Words…". For a row of a list, such as a project, it helps only when you type. When nothing fits, the search opens with what you said, without words such as "could you please".

While a list is open after you spoke, it listens for your pick for some seconds:

| You say | What happens |
| --- | --- |
| "two", "number two", "the second one" | The second row runs. |
| "yes" | The highlighted row runs. |
| "continue" | The highlighted row runs, and it listens for the next command. |
| "stop", "cancel", "wrong" | The list closes. |
| "no" | Nothing, because "go" is often heard as "no". It listens again. |
| anything else | It is taken as the next command. |

What you mean is found by matchers, one after the other: a name, a row of a list, a prefix with a text, then Apple's language model. `voice.matchers` has their order. A [plugin](plugins.md#a-matcher-for-what-you-say) can add one.

`voice.languages` has the languages you speak, `en_US` at first. Each must be a language of Dictation in System Settings, Keyboard. `voice.silence` is how long you are quiet until it sends.

#### Whole sentences

**Do What I Say** takes a sentence that names no command, such as "make it darker". Words that several names have, such as "screen", open the search. Apple's language model on this Mac picks the command, and nothing is sent anywhere. It needs macOS 27 with Apple Intelligence. Accept its terms once with `sudo fm license`, and switch the plugin Apple's Language Model on. Then voice passes such sentences on. You can also pick "Do What I Say" and type the sentence.

You see what was picked before it runs. Press return, or say it as above. `"fm.askFirst": false` runs it at once.

#### Dictate

"Dictate" writes what you say into the app in front, in place of running it. Give it a key, which works like that of "Speak a Command":

```json
{ "key": "ctrl+alt+d", "global": true, "command": "voice.dictate" }
```

It waits twice as long for you to go on, and stops after five minutes. The text is pasted at the end, so it stays on the clipboard.

These are off at first, and need VoiceInput 0.3 or newer. They are in the settings window under Voice, or in `settings.json`:

```json
"voice.words": ["Zotero", "Typst"],
"voice.replace": { "cordo": "Quarto" },
"voice.cleanUp": true,
"voice.mute": true
```

- `voice.words`: names and terms that it should know, 100 at most. Short ones work best.
- `voice.replace`: what it hears and what it writes for it. It looks for whole words, and capitals do not matter.
- `voice.cleanUp`: filler words go, and Apple's language model on this Mac corrects spelling and punctuation. The text comes about a second later. It needs macOS 27 with Apple Intelligence, and its terms accepted once with `sudo fm license`. If the model fails, only the filler words go, and you read why. Read the result: a model can make mistakes.
- `voice.mute`: the sound of the Mac is off while it listens.

After an update of VoiceInput, the first press of the key builds its small program again.

macOS has a dictation of its own, "Start Dictation", which shows the words while you speak.

### Timers, text from the screen and more

These come with Spoons. [Load them](configuration.md#other-spoons) in your `init.js` first.

- [Timers](https://github.com/saemeon/Spoons2#timers): `timer ` and a time and a name, such as `timer 4 min tea`, starts a timer. `timer ` alone lists those that run. The Pomodoro rounds are commands.
- [TextCapture](https://github.com/hugoh/TextCapture.spoon2), by hugoh: with "Copy Text from Screen" you draw an area, or press space for a window, and its text is copied, also from a picture or a video. It needs the Screen Recording permission.
- [KeyboardLock](https://github.com/saemeon/Spoons2#keyboardlock): blocks the keyboard for some seconds, so that you can clean it. A click on its message ends it.
- [AutoQuit](https://github.com/saemeon/Spoons2#autoquit): quits the apps that you named after some minutes without use. From the launcher you can pause it.

### WiiM speakers

These come with the Spoon [WiiM](https://github.com/saemeon/Spoons2#wiim). [Load it](configuration.md#other-spoons) in your `init.js` first. `wiim ` lists the speakers on your network with what they play. Pick one for its volume, source, presets, equaliser, repeat, output and sleep timer.

Each option is a command too, such as "WiiM: Play or Pause". With more than one speaker it asks which one. `wiim.defaultSpeaker` sets the one that is meant. A key can name a speaker:

```json
{ "key": "ctrl+alt+up", "global": true, "command": "wiim.volume.increase", "args": { "entry": "Kitchen" } }
```

macOS asks once whether Hammerspoon 2 may find devices on your local network.

### Films and series

These come with the Spoon [MediaStack](https://github.com/saemeon/Spoons2#mediastack). [Load it](configuration.md#other-spoons) in your `init.js`, and set the address of each service that you have, such as `"plex.address": "http://localhost:32400"`. For the key of a service, run its command Set Token… or Set API Key…: it is kept in the macOS Keychain.

| You type | What you get |
| --- | --- |
| `watch ` and a title | Its page in Plex, for a series that of the next episode |
| `plex ` | What is playing on your server |
| `qbittorrent ` | The downloads with their speed. Pick one to pause or resume it |
| `radarr `, `sonarr ` | What is downloading, what comes next and what is missing. Type a title to see whether you have it, or to add it |

On an IMDb page, `cmd+.` finds the title in Radarr or Sonarr.

### Effects

Confetti, fireworks, weather and more come from the Spoon [ScreenEffects](https://github.com/saemeon/Spoons2). [Load it](configuration.md#other-spoons), and its actions are in the list. One can end a command of your own, here on a key:

```json
{ "key": "ctrl+alt+f", "global": true, "command": "runCommands", "args": { "commands": [
    "system.emptyTrash",
    { "command": "spoons.run", "args": { "spoon": "ScreenEffects", "action": "fireworks" } }
] } }
```

**ScreenEffects: Banner…** asks what the banner says. Type a text, or pick a preset. The presets are the setting `screeneffects.banners`:

```json
"screeneffects.banners": ["Happy Birthday", "Well done", "Ship it"]
```

For a key that always shows the same text, give it: `{ "command": "screeneffects.banner", "args": { "text": "Ship it" } }`.

### More Spoons

**Find Spoons** lists the Spoons that others have made. A pick opens the page of one. [Read its code before you load it](configuration.md#find-a-spoon).
