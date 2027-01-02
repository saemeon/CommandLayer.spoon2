<!-- Made by tools/generate-pages.js (npm run reference) from the plugins; do not edit. -->

# Plugins

Everything in the launcher comes from a plugin. Each has a page with what it needs, how to use it, its commands and its settings. You can switch each one on or off in the settings window. A plugin stands under each of its topics.

- [Apps and Windows](#apps-and-windows): open, arrange and steer them
- [Files and Folders](#files-and-folders): find, make and change them
- [Notes and Papers](#notes-and-papers): what you write and read
- [Web](#web): tabs, links and searches
- [Text](#text): change, translate, say and paste it
- [Answers and Dates](#answers-and-dates): rows that answer as you type, and your calendar
- [AI](#ai): models on this Mac and services
- [Work with Others](#work-with-others): send, and the tools of a team
- [Developer Tools](#developer-tools): code, containers and the terminal
- [The Mac](#the-mac): its settings, sound and network
- [Your Own Entries](#your-own-entries): commands and links that you add
- [The Launcher](#the-launcher): how it looks, orders and opens

The [Spoons](#spoons) at the end are programs of their own. All prefixes and lists in one place are in the [reference](../reference.md).

## Apps and Windows

| Plugin | What it does |
| --- | --- |
| [App Menus](appmenus.md) | Finds a menu item of the app in front by its name and picks it, or copies its path. |
| [Applications](apps.md) | Finds your installed applications with Spotlight, and opens one or switches to it. |
| [AutoQuit](../spoons/AutoQuit.md) | Quits the apps you name when you have not used them for some minutes. A Spoon of its own. |
| [Desktops](spaces.md) | Lists the desktops and fullscreen apps of each screen, which macOS calls Spaces, and goes to the one you pick. |
| [Displays](displays.md) | Changes the resolution and brightness of a display, and which one is the main display. |
| [Windows](windows.md) | Goes to an open window. Moves and resizes the window in front: halves, thirds, fourths, sixths, full screen, next screen or your own layouts, and puts it back. |
| [yabai](yabai.md) | Lists the spaces of the window manager yabai and goes to the one you pick. yabai gives the list and does the switch. |

## Files and Folders

| Plugin | What it does |
| --- | --- |
| [Collection](collection.md) | Collects files and folders from different places, and runs one action on all of them, such as Compress, Move to… or Send by Email. |
| [Files](files.md) | Finds files and folders by name with Spotlight, and lists recent files and downloads. |
| [Images](sips.md) | Resizes, converts and rotates images with macOS's sips. |
| [New](new.md) | One list of all that makes something new: a file, a folder, a note, a task, a browser tab. |
| [Open and Save Dialogs](filedialog.md) | Experimental. With an Open or Save dialog in front, pick a folder in the launcher, and the dialog goes there. Off at first. |
| [PDF](pdf.md) | Splits a PDF into its pages, takes its text out or makes it smaller. |
| [Projects](projects.md) | Lists the folders you work in, and opens one in the editor or with another command. |
| [Screenshots](screenshots.md) | Takes screenshots with macOS's own tools, lists those you have with their pictures, and pastes the latest one. |
| [Text Search](grep.md) | Pick Search In… and a folder, and search the text of its files as you type, from three letters on. |
| [Video](video.md) | Makes a GIF of a video, or makes a video smaller. |
| [zoxide](zoxide.md) | Lists the folders you visit most, as the command line tool zoxide counts them, and opens one. |

## Notes and Papers

| Plugin | What it does |
| --- | --- |
| [Notes](notes.md) | Finds the notes of Apple's Notes app by their title and opens one. |
| [Obsidian](obsidian.md) | Finds the notes of your Obsidian vaults by name and opens one, the one changed last first. |
| [Papers](papers.md) | Opens the page or the arXiv PDF of a paper by its DOI or arXiv number, which you type, select or copy. |
| [PDF](pdf.md) | Splits a PDF into its pages, takes its text out or makes it smaller. |
| [Zotero](zotero.md) | Finds items in your Zotero library by title, author, year or citation key. |

## Web

| Plugin | What it does |
| --- | --- |
| [Browser](browser.md) | Finds open tabs, bookmarks and history, opens web addresses you type and searches the web. |
| [IMDb](imdb.md) | Searches IMDb in the browser for the film, series or person you type. Off at first. |
| [MediaStack](../spoons/MediaStack.md) | Asks Plex, qBittorrent, Radarr and Sonarr what is there, what is downloading and what comes next. A Spoon of its own. |
| [Quicklinks](quicklinks.md) | Searches websites such as Google Scholar and GitHub for the text you type, and opens links that you name in the settings. |
| [Site Commands](sites.md) | Adds commands for one web page: a key of the page, or a script to run in it, for which the browser has to be a Chromium one. |
| [Web View](webview.md) | The small window in which the launcher shows a web page, a file or a result. |
| [yt-dlp](ytdlp.md) | Downloads the video of the page in front, or only its sound. yt-dlp does it in the terminal and knows thousands of sites. |

## Text

| Plugin | What it does |
| --- | --- |
| [Emoji](emoji.md) | Finds an emoji by its name or by another word, such as lol or congrats, and pastes it. |
| [Large Type](largetype.md) | Shows the selected text, or what you type, in large letters across the screen, such as a phone number or a code. |
| [Maccy](maccy.md) | Lists what you copied before, and pastes it again. |
| [QR Code](qrcode.md) | Shows the selected text, or the address of a page or link, as a QR code, for example to open it on your phone. macOS draws it; nothing leaves this Mac. Off at first. |
| [Read Aloud](say.md) | Reads the selected text aloud with a voice of macOS. |
| [Rewrite](rewrite.md) | Corrects, improves or shortens the selected text in its place, up to 2,000 characters. |
| [Selected Text](selection.md) | Uses the text that is selected in any app: looks it up, searches the web for it, copies it or adds it to what you copied. |
| [Snippets](snippets.md) | Pastes texts that you keep in the settings, with the date, the copied text or your answers filled in, and the texts of the Spoon Snippets. |
| [Text](text.md) | Changes the selected or copied text: upper and lower case, JSON (with jq), Base64 and web addresses. |
| [Text from Screen](textcapture.md) | Copies the text in an area of the screen that you select, also from a picture or a video. |
| [Translate](translate.md) | Translates the selected text, or what you type with a language after it, such as “good morning in german”, and copies the result. |

## Answers and Dates

| Plugin | What it does |
| --- | --- |
| [Calculator](calculator.md) | Works out a sum as you type it, such as 12\*7, 80 + 20%, 20% of 80, sqrt(2), ln(10) or sin(1), with angles in radians. |
| [Calendar](calendar.md) | Lists your next events and joins the video call of one. |
| [Colors](colors.md) | Writes a colour that you type, such as #ff8800 or rgb(255, 136, 0), as HEX, RGB, HSL and OKLCH, and copies the one you pick. |
| [Dates and Times](dates.md) | Answers a question about dates as you type it, such as today + 30 days, days until 24 December, time in Tokyo, week number or unix 1700000000. |
| [Timers](../spoons/Timers.md) | Countdown timers with names, several at once, and Pomodoro rounds, in the menu bar. A Spoon of its own. |
| [Todoist](todoist.md) | Lists your tasks of today and those that are overdue, and completes or opens them. Off at first. |
| [Units and Currencies](units.md) | Converts what you type in the launcher, such as 5 miles to km or 20 usd to chf. |

## AI

| Plugin | What it does |
| --- | --- |
| [AI](ai.md) | Asks an AI about the selected text, or what you type. |
| [ChatGPT](chatgpt.md) | Asks ChatGPT what you type, or what AI asks about a selected text. |
| [Claude](claude.md) | Asks Claude what you type, or what AI asks about a selected text: the question opens in Claude's app, or in a terminal with Claude Code. |
| [Do What I Say](fm.md) | Runs the command that you describe in your own words, such as make it darker. Off at first. |
| [Gemini](gemini.md) | Asks Gemini what you type, or what AI asks about a selected text. |
| [Perplexity](perplexity.md) | Asks Perplexity what you type, or what AI asks about a selected text. |
| [Rewrite](rewrite.md) | Corrects, improves or shortens the selected text in its place, up to 2,000 characters. |
| [Translate](translate.md) | Translates the selected text, or what you type with a language after it, such as “good morning in german”, and copies the result. |

## Work with Others

| Plugin | What it does |
| --- | --- |
| [Linear](linear.md) | Lists the open issues that are assigned to you in Linear, and finds any issue by its text. Off at first. |
| [Notion](notion.md) | Finds the pages and databases of your Notion by title and opens them. Off at first. |
| [Share](share.md) | Sends the files selected in Finder, a link or the selected text, with AirDrop or as a new email. macOS's own window opens, and you check it there and send it. |
| [Slack](slack.md) | Lists the channels and people of your Slack workspace, and opens one in Slack's app. Off at first. |
| [Todoist](todoist.md) | Lists your tasks of today and those that are overdue, and completes or opens them. Off at first. |

## Developer Tools

| Plugin | What it does |
| --- | --- |
| [Docker](docker.md) | Lists your Docker containers, the running ones first. |
| [DuckDB](duckdb.md) | Shows what is in a CSV, TSV, Parquet or JSON file: each column with its type, smallest and largest value and empty cells, and the first rows. |
| [Editor](editor.md) | Opens files and folders in the code editor that you choose, such as VS Code, Cursor, Zed or Sublime Text. |
| [Git](git.md) | Runs git on a repository you pick: clone, pull, push and sync, and the work with branches and stashes. |
| [GitHub](github.md) | Lists your GitHub repositories, pull requests and issues, and those of a repository you choose. |
| [Homebrew](brew.md) | Installs a package with Homebrew, searches for one or shows what it is. |
| [lazygit](lazygit.md) | Opens a folder or project in lazygit, a git program for the terminal. |
| [Processes](processes.md) | Lists the running processes, the busiest first, and keeps the list up to date. |
| [SSH Hosts](ssh.md) | Lists the hosts in ~/.ssh/config. |
| [Tasks](tasks.md) | Runs tasks in the terminal: your own, from the file tasks.json beside settings.json, and those of a project, from its .vscode/tasks.json. |
| [Terminal](terminal.md) | Opens folders and runs commands in the terminal app that you choose here: Terminal, WezTerm, kitty or Alacritty. |
| [tldr](tldr.md) | Shows short examples for a command line tool, such as tar or git commit, and copies or pastes the one you pick. |
| [uv](uv.md) | Lists the Python tools and Python versions that uv has installed, to upgrade or remove them, and the packages in the environment of a project. uv does the work, in the terminal. |
| [VS Code](vscode.md) | Opens files, folders and settings in VS Code from any app. |
| [VS Code Bridge](vscodebridge.md) | Runs any VS Code command by its id, also with text you type. Off at first. |
| [WezTerm](wezterm.md) | Lists the open panes of the terminal app WezTerm and goes to the one you pick. |
| [Zellij](zellij.md) | Lists the sessions of Zellij, which splits a terminal into panes and keeps them when you leave. |

## The Mac

| Plugin | What it does |
| --- | --- |
| [Audio Devices](audio.md) | Chooses the device that plays sound and the one that records it. |
| [Bluetooth](bluetooth.md) | Lists the Bluetooth devices that are paired with this Mac, such as headphones. |
| [Keep Awake](keepawake.md) | Keeps the Mac awake, for a number of minutes or until you allow sleep again. |
| [Keyboard Layouts](layouts.md) | Switches the keyboard layout or the input method. |
| [KeyboardLock](../spoons/KeyboardLock.md) | Blocks the keyboard for some seconds, so that you can clean it. A Spoon of its own. |
| [Media](media.md) | Plays, pauses and skips in the app that is playing, and changes or mutes the volume. |
| [My IP](myip.md) | Copies the IP address of this Mac: the one in your own network, or the public one. |
| [Processes](processes.md) | Lists the running processes, the busiest first, and keeps the list up to date. |
| [ScreenEffects](../spoons/ScreenEffects.md) | 37 effects over the screen: confetti, weather, animals, a disco, broken glass, beer, a banner with your text. A Spoon of its own. |
| [Screenshots](screenshots.md) | Takes screenshots with macOS's own tools, lists those you have with their pictures, and pastes the latest one. |
| [System](system.md) | Locks, sleeps, restarts and shuts down the Mac, and logs out. |
| [System Settings](systemsettings.md) | Opens a page of macOS System Settings, or copies its link. |
| [Tailscale](tailscale.md) | Connects this Mac to your Tailscale network and disconnects it. |
| [Text from Screen](textcapture.md) | Copies the text in an area of the screen that you select, also from a picture or a video. |
| [VPN](vpn.md) | Connects and disconnects the VPNs of this Mac, those of apps too. |
| [WiiM](../spoons/WiiM.md) | Finds WiiM network speakers and streamers, reads what they play and steers them. A Spoon of its own. |

## Your Own Entries

| Plugin | What it does |
| --- | --- |
| [AppleScript](applescript.md) | Runs AppleScripts. Each script that you name in the settings is a row in the launcher. |
| [Fortune](fortune.md) | Shows a short random saying from the program fortune. Off at first. |
| [Hammerspoon](hammerspoon.md) | Reloads Hammerspoon, and opens its console, its settings and the folder with its files. |
| [Quicklinks](quicklinks.md) | Searches websites such as Google Scholar and GitHub for the text you type, and opens links that you name in the settings. |
| [Raycast](raycast.md) | Runs the Raycast commands that you list in the settings, and the script commands in your folders. |
| [Shell Commands](shell.md) | Puts your own command lines into the launcher. |
| [Shortcuts](shortcuts.md) | Lists the shortcuts of Apple's Shortcuts app and runs the one you pick. |
| [Site Commands](sites.md) | Adds commands for one web page: a key of the page, or a script to run in it, for which the browser has to be a Chromium one. |
| [Snippets](snippets.md) | Pastes texts that you keep in the settings, with the date, the copied text or your answers filled in, and the texts of the Spoon Snippets. |
| [Tasks](tasks.md) | Runs tasks in the terminal: your own, from the file tasks.json beside settings.json, and those of a project, from its .vscode/tasks.json. |
| [URL Handler](urlhandler.md) | Lets a link run a command, so that a Stream Deck, Karabiner or a shortcut can use the launcher. Off at first. |
| [Your Actions](actions.md) | Adds actions of your own for a text, a file or a link: open an address, run a command line or run a command. |

## The Launcher

| Plugin | What it does |
| --- | --- |
| [Aliases](aliases.md) | Gives an app or a command a short name of yours, such as ff for Firefox. |
| [Ambient Context](ambient.md) | Lets your keys and commands depend on what you copied, on this Mac's name and on whether it is online. |
| [Codicons](codicons.md) | Gives the rows VS Code's icons in place of Apple's SF Symbols, once you choose codicons in the setting quickOpen.iconTheme. |
| [Context](context.md) | Lists what you can do with what is in front of you: the files selected in Finder, the web page, the selected text, the open document and the window. |
| [Developer Tools](developer.md) | Helps to find out why something in the launcher does not work: shows its log, the value of every context key and how long each part takes, and sets how much the log holds. |
| [Do What I Say](fm.md) | Runs the command that you describe in your own words, such as make it darker. Off at first. |
| [Favorites](favorites.md) | Keeps the rows you choose at the top of the first list. |
| [Find Spoons](findspoons.md) | Lists the Spoons for Hammerspoon 2 that are on GitHub, and marks the ones you have loaded. |
| [Forms](form.md) | Asks for several values in one window, when a command, link, script or task of yours needs more than one. |
| [Hammerspoon Chooser](chooser.md) | The plain list with a search field. |
| [Help](help.md) | Shows every list of the launcher, with its prefix if it has one. |
| [Key Panel](keypanel.md) | Shows a list as tiles, each with a key that runs it, such as the media controls and the next keys of a key sequence. |
| [Launcher](workbench.md) | The base of the launcher: its first list, the lists Commands, Home and Recent, its key, and commands to open your settings files, reload and show mistakes. |
| [Menu Bar](menubar.md) | Puts the launcher in the menu bar, with a menu of commands you choose. |
| [Other Spoons](spoons.md) | Runs the actions of the other Hammerspoon Spoons you have loaded. |
| [Ranking](ranking.md) | Orders the rows by how well they match and by what you used. |
| [RichChooser](richchooser.md) | Draws the list with headings, the letters that match, and the colours of a theme. |
| [Run Again](rerun.md) | Runs an earlier command again with the same choices, for example the same branch or window. |
| [Secure Input](secureinput.md) | Warns when a password field keeps the launcher from pressing keys for you, and names the app that causes it. |
| [Settings Window](settingswindow.md) | A window with every setting, list and key. |
| [States](states.md) | Shows what is on or off on this Mac as far as commands need it, such as a VPN or the source of a speaker, and switches it. |
| [Voice](voice.md) | Runs a command that you say, or writes what you dictate into the app in front. |
| [Web View](webview.md) | The small window in which the launcher shows a web page, a file or a result. |
| [Welcome](welcome.md) | The start page. Shows the permissions macOS has given, the programs that are missing and the plugins you can switch on. |

## Spoons

A Spoon is a program of its own for Hammerspoon, which also works without the launcher. [How to load one](../configuration.md#other-spoons).

| Spoon | What it does | By | Version |
| --- | --- | --- | --- |
| [AutoQuit](../spoons/AutoQuit.md) | Quits the apps you name when you have not used them for some minutes. | Simon Niederberger | 0.1.0 |
| [KeyboardLock](../spoons/KeyboardLock.md) | Blocks the keyboard for some seconds, so that you can clean it. | Simon Niederberger | 0.1.0 |
| [KeyPanel](../spoons/KeyPanel.md) | A panel of tiles, each picked with one key, to build menus and key guides with. | Simon Niederberger | 0.5.1 |
| [MediaStack](../spoons/MediaStack.md) | Asks Plex, qBittorrent, Radarr and Sonarr what is there, what is downloading and what comes next. | Simon Niederberger | 0.2.0 |
| [RichChooser](../spoons/RichChooser.md) | A richer version of Hammerspoon's chooser: a list with a search field, whose look you can configure and extend. | Simon Niederberger | 0.24.1 |
| [ScreenEffects](../spoons/ScreenEffects.md) | 37 effects over the screen: confetti, weather, animals, a disco, broken glass, beer, a banner with your text. | Simon Niederberger | 0.22.0 |
| [TextCapture](../spoons/TextCapture.md) | Copies the text in an area of the screen. | hugoh |  |
| [Timers](../spoons/Timers.md) | Countdown timers with names, several at once, and Pomodoro rounds, in the menu bar. | Simon Niederberger | 0.1.0 |
| [VoiceInput](../spoons/VoiceInput.md) | Listens to speech in one or more languages and gives back the text, on this Mac. | Simon Niederberger | 0.3.0 |
| [WiiM](../spoons/WiiM.md) | Finds WiiM network speakers and streamers, reads what they play and steers them. | Simon Niederberger | 0.3.0 |
