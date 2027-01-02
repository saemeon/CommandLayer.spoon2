# Features

What a launcher can do, by topic: what we have, what is being built, what is open, and what we decided against. A no is no end: when it changes, change the row.

As a rule, Command Layer does none of the work itself: it opens, asks or runs a tool that does. So the question for each feature is who does the work.

| Kind | Meaning |
| --- | --- |
| bridge | A tool, an app, a website or a Spoon does it. A plugin here passes on to it |
| Spoon first | No tool that we can use does it, or only a part of another launcher. It is not built here. When it is wanted, it becomes a Spoon, and a plugin passes on to that |
| launcher | Lists, keys and the way of working: the launcher's own job |
| own logic | A plugin here has some logic of its own. An exception to the rule: small ones stay, larger ones can move to a Spoon |
| not wanted | Not here, and no Spoon planned |

- **Number:** fixed, to talk about a feature. What was there from the start has none.
- **Also in:** other launchers or tools where we saw it, and not a full list. "-" means that we saw it in none or did not look. The products are changing; this is as of 2027-01-01.
- **Status:** built means tested with a fake Hammerspoon; what is still to be seen on screen is in `ROADMAP.md`. Behind what is not built is the effort: S up to about 100 lines, M a new plugin or Spoon, L work for ever.

On 2027-01-02: 176 features, 143 built or done by a Spoon, 13 open, 20 not built on purpose.

[The launcher itself](#the-launcher-itself) · [Voice](#voice) · [Apps, windows and displays](#apps-windows-and-displays) · [Files, folders and media files](#files-folders-and-media-files) · [Text and clipboard](#text-and-clipboard) · [Sums, dates and colours](#sums-dates-and-colours) · [Calendar, tasks and notes](#calendar-tasks-and-notes) · [Research](#research) · [Web and questions](#web-and-questions) · [Messages, people and sharing](#messages-people-and-sharing) · [Development](#development) · [System, sound and network](#system-sound-and-network) · [Scripts, automation and Hammerspoon](#scripts-automation-and-hammerspoon)

## The launcher itself

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Lists, prefixes, keys, compact mode, earlier input | Raycast, Alfred | Command Layer | `workbench`, `help` | launcher | built |
|  | Order by match and by use | Raycast, Alfred | Command Layer | `ranking` | launcher | built |
|  | Aliases, and words that a row is found by | Raycast | Command Layer | `aliases` | launcher | built |
| 37 | Favorites on top, moved up or down with a key | Raycast | Command Layer | `favorites` | launcher | built |
|  | Actions on a row with `cmd+k`, and tasks of your own | Raycast, Alfred, LaunchBar | Command Layer | `tasks` | launcher | built |
| 17 | Copy a link to a command, and configure a command, from `cmd+k` | Raycast | Command Layer | `workbench` | launcher | built |
|  | What can be done with the selection, the page or the window in front | Alfred | Command Layer | `context` | launcher | built |
|  | Run an earlier command again with the same choices | - | Command Layer | `rerun` | launcher | built |
|  | Ask for several values in one window | Raycast | Command Layer | `form` | launcher | built |
|  | Commands and keys that depend on the clipboard, the Mac or the network | - | Command Layer | `ambient`, `states` | launcher | built |
|  | Settings window, start page, icon in the menu bar | Raycast, Alfred | Command Layer | `settingswindow`, `welcome`, `menubar` | launcher | built |
|  | Themes, and how a list is drawn | Raycast, Alfred | Spoon RichChooser, Spoon KeyPanel | `chooser`, `richchooser`, `keypanel`, `codicons` | launcher | built |
|  | Find a fault: log, context keys, times, blocked keys | - | Command Layer | `developer`, `secureinput` | launcher | built |
| 12 | Placeholders in links, commands and tasks: date, clipboard, upper case, trim | Raycast, Alfred | Command Layer | `workbench` | launcher | built |
|  | One list of all that makes something new | - | Command Layer | `new` | launcher | built |
|  | Sets of settings with a name, and export and import of one | VS Code | Command Layer | `profiles` | launcher | built |
|  | A second command on return with `cmd`, and your choice of what return does | Alfred | Command Layer | - | launcher | built |
|  | What runs now, and stopping it | VS Code | Command Layer | `menubar` | launcher | built |
| 24 | The same settings on several Macs | Raycast | your dotfiles | - | launcher | built, a description |
| 25 | The names of the permissions in macOS 27.3 | Raycast, Alfred | Command Layer | `welcome` | launcher | built |
| 63 | Send the typed text elsewhere, also when rows match | LaunchBar | Command Layer | - | launcher | built |
| 35 | Pass a result to the next command | Alfred | Command Layer | - | launcher | built |
| 64 | Select several rows of any kind, then act on all | Alfred, Quicksilver, rofi | Command Layer | - | launcher | built |
| 34 | One modifier, or a double tap, as a key | Raycast | Command Layer | - | launcher | built |
| 44 | A grid in place of a list | Raycast, Alfred | Command Layer | - | launcher | built |
| 62 | A store of our own, a visual editor, a remote for the phone | Raycast, Alfred | nothing | - | launcher | no: large, and Spoons have their list |
|  | A dock or a shelf beside the launcher | - | nothing | - | launcher | no: a second launcher to look after |
|  | Suggested keys | - | nothing | - | launcher | no |
|  | A sandbox for plugins | - | nothing | - | launcher | no: Hammerspoon has none |

## Voice

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Say a command | - | Spoon VoiceInput | `voice` | bridge | built |
|  | Describe a command in your own words | - | `fm`, Apple's model on the Mac | `fm` | bridge | built |
|  | Dictate into the app in front | Raycast | Spoon VoiceInput | `voice` | bridge | built |
|  | Read a text aloud | - | macOS | `say` | bridge | built |
| 27 | Dictation with words of your own, clean-up and a history | Raycast | Spoon VoiceInput 0.3.0, without a history | `voice` | Spoon first | built, without a history: Dictate passes your words and the clean-up to the Spoon |

## Apps, windows and displays

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Open, switch to, hide and quit an app | Raycast, Alfred | macOS | `apps` | bridge | built |
| 3 | Restart and force quit an app | Raycast, Alfred | macOS | `apps` | bridge | built |
| 4 | Quit all apps, quit all but this, hide the others | Raycast, Alfred | macOS | `apps` | bridge | built |
|  | Quit apps that are not used | Raycast | Spoon AutoQuit | `spoons` | bridge | built |
|  | Any menu item of the app in front | Raycast | macOS | `appmenus` | bridge | built |
| 43 | Recent documents of an app, while it runs | Alfred, KRunner | macOS | `appmenus` | bridge | built |
|  | List the windows and go to one | Raycast | macOS | `windows` | bridge | built |
| 8 | Move and resize a window: halves to sixths, or an exact size | Raycast | macOS | `windows` | own logic | built |
| 9 | Put a window back to its last place | Raycast | macOS | `windows` | own logic | built |
| 10 | Save all windows and put them back | Raycast, PowerToys | macOS | `windows` | own logic | built |
|  | Desktops: list, go to, add, remove | - | Mission Control | `spaces` | bridge | built |
|  | Spaces of yabai | - | `yabai` | `yabai` | bridge | built |
|  | Resolution, brightness and main display | - | macOS, BetterDisplay | `displays` | bridge | built |
| 31 | Block apps and websites for a time | Raycast | nothing yet | - | Spoon first | open: it runs all the time · M |
|  | A window that stays on top | PowerToys | nothing | - | not wanted | no: macOS has no public way for windows of other apps |
| 55 | Hyper key | Raycast | Karabiner | - | not wanted | no: another program does it |

## Files, folders and media files

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Find files and folders, recent files, downloads, screenshots | Raycast, Alfred | Spotlight | `files`, `screenshots` | bridge | built |
| 45 | Sort a folder by date, and folders only | Raycast | Spotlight | `files` | bridge | built |
|  | Quick Look, rename, compress, move | Alfred, LaunchBar | macOS | `files` | bridge | built |
| 46 | New file, also from a template | Alfred, PowerToys | macOS | `files` | bridge | built |
| 18 | Collect files from several places, then act on all | Alfred | Command Layer | `collection` | own logic | built |
| 19 | Go to a folder in an Open or Save dialog | Alfred, Flow Launcher, Listary | macOS | `filedialog` | bridge | built, experimental |
| 20 | Paste the latest screenshot | Raycast | macOS | `screenshots` | bridge | built |
|  | Search the text of files | - | ripgrep | `grep` | bridge | built |
|  | Folders that you visit most | - | zoxide | `zoxide` | bridge | built |
| 21 | PDF: split, take the text out, make smaller | Alfred | `qpdf`, `pdftotext`, macOS | `pdf` | bridge | built |
|  | Pictures: resize, convert, rotate | Raycast | `sips` | `sips` | bridge | built |
| 47 | Video: to GIF, or smaller | Raycast | `ffmpeg` | `video` | bridge | built |
|  | Download the video of a page | Raycast, Flow Launcher | `yt-dlp` | `ytdlp` | bridge | built |
|  | What is in a CSV, Parquet or JSON file | - | DuckDB | `duckdb` | bridge | built |
| 71 | The document that is open in the app in front, as a file | Spoon CopyPath | macOS | `files` | bridge | built |
| 41 | Search screenshots by the text in them | Raycast | nothing yet | - | Spoon first | open: it needs an index · M |
| 61 | A file index of our own | Raycast | Spotlight | - | not wanted | no: Spotlight has one |

## Text and clipboard

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 67 | Clipboard history: search and paste a copy | Raycast, Alfred | Maccy | `maccy` | bridge | built |
| 11 | Snippets: a list that pastes, and a key that expands a prefix | Raycast, Alfred | files in VS Code's form, Spoon Snippets | `snippets` | own logic | built; could become a Spoon |
| 29 | Snippets that expand while you type | Raycast, Alfred | Spoon Snippets | - | bridge | done by that Spoon |
| 13 | Correct, improve or shorten the selected text in place | Raycast | `fm`, Apple's model on the Mac | `rewrite` | bridge | built |
| 14 | Translate, also while you type | Raycast | macOS | `translate` | bridge | built |
|  | Look up, search for or copy the selected text | Raycast, Alfred | macOS | `selection` | bridge | built |
|  | JSON, upper and lower case, Base64, web addresses, hash, UUID | Raycast, PowerToys | `jq`, macOS | `text` | bridge | built |
|  | Paste as plain text or as Markdown | PowerToys | `pandoc`, macOS | `text` | bridge | built |
| 22 | Word count, password generator, IP address | Raycast | macOS, ipify | `text`, `myip` | bridge | built |
|  | Large Type | Alfred | Command Layer | `largetype` | own logic | built |
|  | QR code of a text or a link | Raycast | macOS | `qrcode` | bridge | built |
|  | Text from an area of the screen | Raycast, PowerToys | Spoon TextCapture | `textcapture` | bridge | built |
|  | Emoji and symbols | Raycast, Wox | a grid of our own, macOS's panel | `emoji`, `system` | bridge | built |
| 73 | Add the selected text to what is copied | Alfred, LaunchBar | macOS | `selection` | bridge | built |
| 38 | Paste several copies in order | Raycast | nothing yet | - | Spoon first | open: it has to follow every copy · S–M |
| 53 | A clipboard history of our own | Raycast, Alfred | Maccy | - | not wanted | no: Maccy does it |
|  | A tool for regular expressions, lorem ipsum | Raycast | nothing | - | not wanted | no |

## Sums, dates and colours

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Sums | Raycast, Alfred | `bc` | `calculator` | bridge | built |
| 1 | Percentages in sums | Raycast | `bc` | `calculator` | bridge | built |
|  | Units and currencies | Raycast | `qalc` | `units` | bridge | built |
| 2 | Dates, time zones, calendar week, Unix time | Raycast, PowerToys, KRunner | Command Layer | `dates` | own logic | built |
| 39 | Colours: convert, contrast | Raycast, PowerToys | Command Layer | `colors` | own logic | built |
| 23 | Pick a colour from the screen | Raycast, PowerToys | Spoon ColorPicker | `spoons` | bridge | done by that Spoon |
| 56 | Weather, flights, shares, travel time | Raycast | a website each | - | not wanted | no: each needs a service, and a link opens the page |

## Calendar, tasks and notes

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Next events, and join the call | Raycast | macOS | `calendar` | bridge | built |
| 7 | The next event on top of the empty launcher | Raycast | macOS | `calendar` | bridge | built |
| 40 | Make a calendar event from one line | Raycast | Calendar | `calendar` | own logic | built |
| 33 | Copy when I am free | Raycast | macOS | `calendar` | own logic | built |
| 6 | Reminders: list, complete, add | Raycast | macOS | `calendar` | bridge | built |
|  | Timers | Raycast | Spoon Timers | `spoons` | bridge | built |
|  | Todoist | Raycast | Todoist | `todoist` | bridge | built |
|  | Linear | Raycast | Linear | `linear` | bridge | built |
|  | Apple Notes | Raycast | Notes | `notes` | bridge | built |
|  | Obsidian | Raycast | Obsidian | `obsidian` | bridge | built |
|  | Notion | Raycast | Notion | `notion` | bridge | built |
| 32 | The next event in the menu bar | Raycast | nothing yet | - | Spoon first | open: it runs all the time · S |
| 48 | Jira | Raycast | Jira | - | bridge | open, if it is used · S |
| 50 | Google Workspace | Raycast | Google | - | bridge | open, if it is used: needs a sign-in · M |
| 60 | Notes of our own | Raycast | nothing yet | - | Spoon first | not here: a notes Spoon could, and the launcher would open it · L |

## Research

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Zotero: find a paper, open its PDF, copy its citation | - | Zotero | `zotero` | bridge | built |
| 69 | Papers by DOI or arXiv number: page, PDF, BibTeX, reference | - | doi.org, arXiv, Zotero | `papers` | bridge | built |

## Web and questions

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Tabs, bookmarks, history, web addresses | Raycast, Alfred | the browser | `browser` | bridge | built |
|  | Commands for one web page | - | the browser | `sites` | bridge | built |
|  | A web page in a small window | - | macOS | `webview` | bridge | built |
| 15 | Links of your own, in the app or the tab that you choose | Raycast, Alfred | the browser | `quicklinks` | bridge | built |
| 16 | Web searches, with Google Scholar | Alfred | the browser | `quicklinks` | bridge | built |
|  | IMDb | - | the browser | `imdb` | bridge | built |
|  | Ask Claude, ChatGPT, Gemini or Perplexity | Raycast | their app or page | `ai`, `claude`, `chatgpt`, `gemini`, `perplexity` | bridge | built |
|  | Go to a running session of Claude Code | - | Claude Code | `claude` | bridge | built |
| 28 | Send the window in front to Claude | Raycast | Claude | - | bridge | open: how Claude's app takes a picture is not known · M |
| 52 | A chat with an AI of our own, with memory and agents | Raycast | Claude and others | - | Spoon first | not here: a Spoon or an app could, and the launcher would open it · L |
| 57 | Search suggestions while you type | Raycast, Alfred | a search engine | - | not wanted | no: it sends every letter |

## Messages, people and sharing

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Share files, links and text: AirDrop, email | - | macOS | `share` | bridge | built |
|  | Slack: channels, people, messages | Raycast | Slack | `slack` | bridge | built |
| 74 | Microsoft Teams: mute and unmute | - | Spoon TeamsControl | `spoons` | bridge | open: load the Spoon, build nothing |
| 75 | Go to a chat in WhatsApp or Discord | - | WhatsApp, Discord | - | bridge | open: not known whether the apps allow it · S–M |
| 42 | Contacts | Raycast, Alfred | Contacts | - | bridge | open: may be slow · M |
| 49 | Zoom | Raycast | Zoom | - | bridge | open, if it is used: needs a sign-in · M |
| 59 | Mail, Gmail and WhatsApp: read and search | Raycast | Mail and others | - | bridge | no, for now: their apps do it · M |
| 58 | Login codes and messages from Messages and Mail | Raycast, Alfred | Messages, Mail | - | not wanted | no: it reads private messages |
|  | Tokens and passwords from a password manager: copy, paste, show | Raycast, Alfred | Proton Pass, 1Password, Bitwarden, Keychain, GitHub's tool | `secrets` | bridge | built; filling in a login is left to their own apps |

## Development

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | VS Code: commands, files, any command by its id | Raycast | VS Code | `vscode`, `vscodebridge` | bridge | built |
|  | Open in the editor or the terminal that you chose | Raycast | your apps | `editor`, `terminal` | bridge | built |
|  | Projects | Raycast | VS Code, zoxide, git | `projects` | bridge | built |
|  | git, GitHub, lazygit | Raycast, Alfred | `git`, `gh`, `lazygit` | `git`, `github`, `lazygit` | bridge | built |
|  | Docker | Raycast | `docker` | `docker` | bridge | built |
|  | Homebrew | Raycast | `brew` | `brew` | bridge | built |
|  | Python tools and packages | - | `uv` | `uv` | bridge | built |
|  | SSH hosts | Alfred | `ssh` | `ssh` | bridge | built |
|  | Tasks of a project | - | VS Code's `tasks.json` | `tasks` | bridge | built |
|  | Examples for a command line tool | - | tealdeer | `tldr` | bridge | built |
|  | Panes of WezTerm | - | `wezterm` | `wezterm` | bridge | built |
| 70 | Zellij sessions | - | `zellij` | `zellij` | bridge | built |
|  | A terminal inside the launcher | Wox | your terminal app | - | not wanted | no: the terminal opens |

## System, sound and network

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Lock, sleep, restart, shut down, trash, eject, dark mode | Raycast, Alfred | macOS | `system` | bridge | built |
| 5 | Sleep displays, set the volume, hidden files, Stage Manager | Raycast, Alfred | macOS | `system`, `audio` | bridge | built |
| 36 | Dismiss notifications | Raycast | macOS | `system` | bridge | built |
| 30 | Start a Focus of macOS | Raycast, Alfred | Shortcuts | `shortcuts` | bridge | built |
|  | Panes of System Settings | Raycast, Alfred | macOS | `systemsettings` | bridge | built |
|  | Processes and ports: list, quit | Raycast | macOS | `processes` | bridge | built |
|  | Keep the Mac awake | Raycast | macOS | `keepawake` | own logic | built |
|  | Play, pause, skip, volume | Raycast, Alfred | macOS | `media` | bridge | built |
|  | Sound devices, microphone | Raycast | macOS | `audio` | bridge | built |
|  | WiiM speakers | - | Spoon WiiM | `spoons` | bridge | built |
|  | Plex, qBittorrent, Radarr, Sonarr | Raycast | Spoon MediaStack | `spoons` | bridge | built |
|  | Bluetooth devices | Raycast, Albert | macOS | `bluetooth` | bridge | built |
|  | Keyboard layouts | - | macOS | `layouts` | bridge | built |
|  | Lock the keyboard to clean it | Raycast | Spoon KeyboardLock | `spoons` | bridge | built |
|  | Tailscale | Raycast | `tailscale` | `tailscale` | bridge | built |
| 72 | VPN connections | Raycast | `scutil` | `vpn` | bridge | built |
| 51 | Home Assistant | Raycast | Home Assistant | - | bridge | open, if it is used · M |
|  | Wi-Fi networks | rofi, Vicinae | macOS's menu | - | not wanted | no: macOS's menu does it |
|  | Speed test | Raycast | a website | - | not wanted | no |
|  | Mouse tools, other meanings for keys | PowerToys | other programs | - | not wanted | no: other programs do it |

## Scripts, automation and Hammerspoon

| # | Feature | Also in | Done by | Plugin | Kind | Status |
| --- | --- | --- | --- | --- | --- | --- |
|  | Command lines as rows, and scripts that give a list | Raycast, Alfred | your shell | `shell` | bridge | built |
|  | AppleScripts | Raycast, Alfred | `osascript` | `applescript` | bridge | built |
|  | Apple's Shortcuts, and a shortcut that runs a command | Raycast | Shortcuts | `shortcuts`, `urlhandler` | bridge | built |
|  | Commands of Raycast | Raycast, Vicinae | Raycast | `raycast` | bridge | built |
|  | Raycast's script files, without Raycast | Raycast, Vicinae | your scripts | `scriptcommands` | bridge | built |
|  | A link that runs a command | Raycast, Alfred | macOS | `urlhandler` | bridge | built |
| 26 | Commands from the command line, for an agent such as Claude Code | Raycast, as an MCP server | `hs2` | - | bridge | built, a description; no server of our own |
| 65 | Run a command when something happens: a display, an app, a time | Quicksilver | Shortcuts, Spoon MacWatcher, `init.js` | - | bridge | built, a description; no engine of our own |
| 66 | A script uses the launcher as its picker | rofi, Vicinae | `hs2` | - | bridge | built, a description |
|  | Actions of other Spoons, and their settings | - | your Spoons | `spoons` | bridge | built |
| 68 | Find Spoons of the community | Raycast, for its extensions | awesome-hs2 | `findspoons` | bridge | built |
|  | Reload Hammerspoon, open its console | - | Hammerspoon | `hammerspoon` | bridge | built |
|  | Sayings, effects on the screen | - | `fortune`, Spoon ScreenEffects | `fortune`, `spoons` | bridge | built |
| 54 | Widgets | Raycast | Apple's Shortcuts widget for a button; nothing yet for live content | - | Spoon first | open: the button is described and not tried · S |
|  | Games, GIF search | Raycast | nothing | - | not wanted | no |
