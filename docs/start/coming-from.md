# Coming from another tool

Much of what Raycast, Alfred, Spotlight and VS Code do is here too, and some of it is not. This page says for each feature what to use here and what is missing. It was compared on 2 January 2027 with the manuals of Raycast 2, Alfred 6 and VS Code, and with Spotlight in macOS 26. These tools have changed since then.

You can keep the other tool. Nothing here needs Raycast or Alfred. One app or Spoon does the work of some features, such as Maccy for the clipboard.

## Make the launcher feel like the other tool

`New Profile…` makes a [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) and has the field "Like". It changes the look, the keys and, where it is known, the order of the rows. With Copy of Default you keep your links, your favourites and your own keys.

| Like | Opens with | Looks | Its keys and words |
|---|---|---|---|
| Raycast | `alt+space` | One line for each row | `cmd+return` Reveal in Finder, `ctrl+n` and `ctrl+p` down and up, `cmd+f` Add to Favorites, `shift+cmd+up` and `shift+cmd+down` move a favorite, `cmd+w` closes, `cmd+,` Settings |
| Alfred | `alt+space` | Only a large search field until you type, then `cmd+1` to `cmd+9` on the rows | A space in the empty field finds files, `right` shows the commands on a row, `cmd+return` Reveal in Finder, `cmd+y` Quick Look, `alt+cmd+c` Clipboard, `cmd+,` Settings. The words `open`, `google`, `wiki`, `amazon`, `maps`, `lock`, `sleep`, `sleepdisplays`, `screensaver`, `restart`, `shutdown`, `logout`, `emptytrash`, `eject`, `quitall`, `volup`, `voldown`, `mute` and `snip` |
| Spotlight | `cmd+space` | Only a large search field until you type | `cmd+1` Applications, `cmd+2` Files, `cmd+3` Commands, `cmd+4` Clipboard, `cmd+r` Reveal in Finder |
| VS Code | Your key | Small rows | `ctrl+r` Projects, `ctrl+w` Windows, `cmd+,` Settings |

- It comes close and is not the same. Everything is in the files of the profile, where you can change it.
- **The order of the rows.** Raycast: what you use often and lately comes first, and while you type the better match wins. VS Code: what you used last comes first, also while you type, and the letters match as in its command palette. Alfred and Spotlight do not say how they order, so the order stays that of the profile you start from.
- The looks need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html), and the clipboard needs the app [Maccy](https://maccy.app).
- The other tool has to be closed or have another key, or both take the same one. For `cmd+space`, switch off "Show Spotlight search" in System Settings, Keyboard, Keyboard Shortcuts.

## Raycast

| In Raycast | Here | What is missing |
|---|---|---|
| Root search, Action Panel | The first list, and `cmd+k` for the commands on a row | Fields for arguments in the search bar: the launcher asks after you pick |
| Aliases, hotkeys, favourites, fallback commands | All four: [search](../configure/search.md#aliases-favorites-and-fallbacks), [keys](../configure/keys.md) | |
| Clipboard History | **Clipboard**, with the app [Maccy](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html) | You pin and delete copies in Maccy's own window |
| File Search | [Files](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html) with `cmd+p`, and [Text Search](https://saemeon.github.io/CommandLayer.spoon2/plugin-grep.html) | |
| Snippets | [Snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html), in the form of VS Code's | Import from Raycast. To expand a text while you type, load the Spoon [Snippets](https://github.com/treyg/hs2-spoons) |
| Quicklinks | [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html) | Import from Raycast, and the icons of the websites |
| Window Management | [Windows](https://saemeon.github.io/CommandLayer.spoon2/plugin-windows.html), with layouts of your own | Gaps, and going through several sizes with one key. Rectangle can do this, and the launcher can pass the moves to it |
| Calculator | [Calculator](https://saemeon.github.io/CommandLayer.spoon2/plugin-calculator.html), [Units and Currencies](https://saemeon.github.io/CommandLayer.spoon2/plugin-units.html), which needs `qalc`, and [Dates and Times](https://saemeon.github.io/CommandLayer.spoon2/plugin-dates.html) | A list of earlier results, weather, flights and shares |
| Calendar, Reminders | [Calendar](https://saemeon.github.io/CommandLayer.spoon2/plugin-calendar.html) | To accept or decline an event, and the day in the menu bar |
| Emoji, Screenshots, Translate | [Emoji](https://saemeon.github.io/CommandLayer.spoon2/plugin-emoji.html), [Screenshots](https://saemeon.github.io/CommandLayer.spoon2/plugin-screenshots.html), [Translate](https://saemeon.github.io/CommandLayer.spoon2/plugin-translate.html) | Skin tones, and a search for the words in a screenshot |
| System commands | [System](https://saemeon.github.io/CommandLayer.spoon2/plugin-system.html), [Audio Devices](https://saemeon.github.io/CommandLayer.spoon2/plugin-audio.html), [Displays](https://saemeon.github.io/CommandLayer.spoon2/plugin-displays.html) | Wi-Fi, Bluetooth and Night Shift on and off. A shortcut in Apple's Shortcuts can do it, and [Shortcuts](https://saemeon.github.io/CommandLayer.spoon2/plugin-shortcuts.html) lists yours |
| Applications | [Applications](https://saemeon.github.io/CommandLayer.spoon2/plugin-apps.html): open, hide, quit, restart | To uninstall an app |
| Script Commands | [Script Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-scriptcommands.html) runs the same files | Nothing runs in the background, so an `inline` script does not show its output in the list |
| Deeplinks | [URL Handler](https://saemeon.github.io/CommandLayer.spoon2/plugin-urlhandler.html), for the commands that you allow | |
| Auto Quit | The Spoon [AutoQuit](https://saemeon.github.io/CommandLayer.spoon2/spoon-AutoQuit.html) | |
| Focus | [Shortcuts](https://saemeon.github.io/CommandLayer.spoon2/plugin-shortcuts.html) starts a Focus of macOS | It blocks no apps and no websites |
| Notes | [Notes](https://saemeon.github.io/CommandLayer.spoon2/plugin-notes.html) for Apple Notes, and [Obsidian](https://saemeon.github.io/CommandLayer.spoon2/plugin-obsidian.html) | A window with a note that stays on top |
| AI | [AI](https://saemeon.github.io/CommandLayer.spoon2/plugin-ai.html) opens your question in Claude, ChatGPT, Gemini or Perplexity. [Rewrite](https://saemeon.github.io/CommandLayer.spoon2/plugin-rewrite.html) corrects a text on this Mac | A window for a chat, and AI that uses your extensions |
| Hyper Key | Nothing. The app Karabiner-Elements does it | |
| Contacts | Nothing | |
| Store | [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), which are plugins and Spoons | Extensions of Raycast do not run here, and there are far fewer |
| Cloud Sync | Your [settings are files](../configure/settings.md), for a repository or a folder that you sync | Sync by itself |
| iPhone, Windows, teams | Nothing. The launcher is for one person on a Mac | |

### If you like Raycast's version better

Keep Raycast, and open its commands from here. While Raycast is installed, Clipboard History, Search Files, Search Snippets and AI Chat are in the first list: type `raycast`. For another command:

1. In Raycast, press `cmd+k` on the command and pick Copy Deeplink.
2. Add it to the setting `raycast.commands`, with a name. It is on the page Raycast of the settings window.

It can have a text that you type: [how to send it](https://saemeon.github.io/CommandLayer.spoon2/plugin-raycast.html#your-own-list-of-commands). To let Raycast move your windows, set `"windows.provider": "raycast"`.

## Alfred

| In Alfred | Here | What is missing |
|---|---|---|
| `open`, `find`, `in` | `cmd+p` finds files, `cmd+k` has Reveal in Finder, and [Text Search](https://saemeon.github.io/CommandLayer.spoon2/plugin-grep.html) looks in the text | `tags`: no search for Finder's tags |
| Universal Actions, File Buffer | `cmd+k`, `cmd+.` for what is selected in an app, and [Collection](https://saemeon.github.io/CommandLayer.spoon2/plugin-collection.html) | |
| Web searches with a keyword | [Quicklinks](https://saemeon.github.io/CommandLayer.spoon2/plugin-quicklinks.html) with a `prefix` | |
| Bookmarks | [Browser](https://saemeon.github.io/CommandLayer.spoon2/plugin-browser.html) | Those of Safari |
| Clipboard History, Snippets | As for [Raycast](#raycast) | |
| `define`, `spell` | `Look Up` opens the Dictionary for a selected text | The answer in the list, and spelling |
| Terminal with `>` | [Shell Commands](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html) that you name. Here `>` lists the commands | To run any text that you type |
| Large Type, 1Password | [Large Type](https://saemeon.github.io/CommandLayer.spoon2/plugin-largetype.html), [Secrets](https://saemeon.github.io/CommandLayer.spoon2/plugin-secrets.html) | |
| Music | [Media](https://saemeon.github.io/CommandLayer.spoon2/plugin-media.html) plays, pauses and skips | A search of your music |
| Script Filter | A [list from a command line](https://saemeon.github.io/CommandLayer.spoon2/plugin-shell.html#lists-from-a-command-line) reads the same JSON: `title`, `subtitle`, `arg`, `icon` and some more | `variables`, `mods`, `rerun` and `cache` |
| Workflows | [Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), [keys](../configure/keys.md) and [plugins](../write/plugin.md) | An editor with blocks, and the gallery. Workflows of Alfred do not run here |
| Contacts, Alfred Remote, usage statistics | Nothing | |

## Spotlight

| In Spotlight | Here | What is missing |
|---|---|---|
| Apps, files, settings, sums | The first list. Files are in a list of their own, `cmd+p` | Mails, messages, contacts and photos |
| Clipboard | **Clipboard**, with the app [Maccy](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html) | |
| Actions of apps | The commands of the plugins, and your [Shortcuts](https://saemeon.github.io/CommandLayer.spoon2/plugin-shortcuts.html) | An action that an app gives to Spotlight, until you put it into a shortcut |
| Quick keys | [Aliases](https://saemeon.github.io/CommandLayer.spoon2/plugin-aliases.html) | |
| Answers from the web | `Search the Web` opens your browser | The answer in the list |

The launcher finds files through Spotlight's index. So leave the indexing on, also if you give `cmd+space` to the launcher.

## VS Code

The names and keys come from VS Code, so most of what you know holds: `cmd+shift+p`, `cmd+p`, `>`, `?`, [`settings.json`](../configure/settings.md), [`keybindings.json` with `when`](../configure/keys.md), [`tasks.json`](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), [snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) and [profiles](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html). These differ:

| In VS Code | Here |
|---|---|
| A key works in VS Code only | A key works while the launcher is open. With `"global": true` it works in every app |
| `systemWide` | `global`, which also takes a `when` |
| Settings of a workspace | None. A profile has settings of its own, and is for the whole Mac |
| `@`, `#` and `:` in Quick Open | None, as they need an open editor |
| The Marketplace | [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) of the launcher. Those of VS Code do not run here |
| Settings Sync | Your settings are files, for a repository or a folder that you sync |
| An exported profile | Another kind of file. Neither tool reads that of the other |

From the launcher you can open files, projects and settings [in VS Code](https://saemeon.github.io/CommandLayer.spoon2/plugin-vscode.html), and run its commands while it is in front.
