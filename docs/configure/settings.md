# Settings window and files

Change everything in a window, or in the files that it writes. Both are the same settings. The settings of a plugin, with examples, are on [its own page](https://saemeon.github.io/CommandLayer.spoon2/extensions.html). All settings of the launcher itself are in [the reference](https://saemeon.github.io/CommandLayer.spoon2/reference.html).

## Settings window

![The settings window: the pages at the left, and the settings of the plugin Quicklinks with its links as rows](../../assets/settings.png)

"Open Settings", in the launcher or the menu bar, opens it.

The window belongs to Hammerspoon, so it is under Hammerspoon's icon in the Dock. A click on that icon opens Hammerspoon's console. To open these settings instead, choose "Call hs.onRelaunch" for "When launched while running" in Hammerspoon's own settings, on the page Advanced.

| Page | What is on it |
|---|---|
| Changed | Everything you have changed |
| General, Search, Appearance | The settings of the launcher itself. Search also has the aliases, the favorites and whether the first list offers fallbacks. General lists the keys you start with |
| Voice | Everything on [voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html): its switch, settings and keys. The plugin Voice has the same page. Here only while VoiceInput is loaded |
| Keybindings | Every key, with what it runs and when it works. Click a row to add or remove its keys. The settings for key sequences are folded on top |
| Lists | For each list: its keys, sources, prefix, order and what comes first. New lists are made here. The lists of a plugin that is off are not shown |
| Plugins | For each plugin, under its topic: what it needs and which permissions, its switch, its settings, its lists and its commands. A command has an alias, its keybindings and a switch, and so has each app on the page Applications |
| About | The version, and links to the changelog, the code and the documentation |

- The search covers settings, keys, lists and plugins. A blue bar marks what you changed; Reset puts the default back.
- "Set Keybinding…", in the actions of a row (`cmd+k`), opens the window at that row. "Configure Command" and "Configure Plugin" open it at a command and at its plugin.
- An entry of a list, such as a link or a shell command, is one row. Click it to edit it.
- The pages of the plugins [Tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) and [Snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html) show your entries as rows too, and write into their files.
- A mistake in your files is counted at the top and shown at its setting. One in `<command>.requires` is only in the list of problems, as these settings have no field in the window yet.

The window has no settings of its own. It reads what the launcher and the plugins declare, shows what your files say, and writes your change into them:

- Only the changed value is written. Your comments, order and layout stay. A value set back to its default is taken out.
- A file with a mistake is not written. The window says so until the mistake is solved.
- You can edit the files by hand at any time; the window shows it.

Your own plugins get a page too. See [Settings of a plugin](../write/plugin.md#settings-of-a-plugin).

### Keys and tokens

Some plugins need a token or a key of an account, such as [Todoist, Notion, Linear and Slack](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#work-with-others). "Set Token…" asks for it in a dialog that hides it, and "Remove Token" takes it away. In the window these are the buttons Set… and Remove on the page of the plugin. The window shows only whether there is one.

It is kept in macOS's Keychain and never in `settings.json`; one that you write there is shown as a mistake. Every Spoon and every plugin that you load can read what Hammerspoon keeps in the Keychain, so load only those that you trust. Other apps cannot read it.

## Files

The files are in `~/.config/Hammerspoon2/commandlayer/`, or in the folder set as `userDir`:

```js
hs.spoons.use("CommandLayer", {
    source: "saemeon/CommandLayer.spoon2",
    config: { userDir: "~/dotfiles/commandlayer" },
    start: true,
})
```

- `settings.json`: settings as in VS Code, for example `"quickOpen.iconTheme": "codicons"`. `"$schema": "./settings.schema.json"` turns on completion in an editor.
- `keybindings.json`: a list of keys.
- `tasks.json`: [your own tasks](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), in VS Code's format. "Open User Tasks" makes and opens it. Each task is a command.
- `snippets/`: [your snippets](https://saemeon.github.io/CommandLayer.spoon2/plugin-snippets.html), in VS Code's format.
- `sites/*.jsonc`: commands for one web page, `{ "name", "match", "commands": [{ "title", "keys" or "js" }] }`; `match` is a regular expression on the URL. `js` works in Chromium browsers only: switch on View, Developer, Allow JavaScript from Apple Events there first.
- `templates/`: files to [start a new file from](https://saemeon.github.io/CommandLayer.spoon2/plugin-files.html#settings-for-new-files).
- `profiles/`: [more sets](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) of settings, keys, tasks and snippets, such as one for work, as in VS Code. "New Profile…" makes one.
- `plugins/`: your own plugins, one file each. A small one can also be [in your `init.js`](../write/plugin.md#in-your-initjs).

The launcher reloads the files when they are saved and shows mistakes in one alert. A wrong value is left out, and the rest counts. A file that cannot be read, for example because of a missing comma, does not count at all until you correct it: all settings are the defaults, or your own keys are gone and the default ones are back. "Show Problems" lists every mistake. A change to a plugin needs a reload of Hammerspoon.

## Several Macs

The [files](#files) can lie in a repository of your dotfiles, so that every Mac has the same launcher. Set `userDir` to the folder there, or make the usual folder a link to it. With a link for each single file the launcher does not notice when `git pull` changes one: run "Command Layer: Reload" then.

| Goes with the files | Stays on each Mac |
|---|---|
| `settings.json`, with your links, favorites and aliases | `state.json`: the rows you used and the texts you typed, also in the folder of a profile |
| `keybindings.json` | `arrangements.json`: saved [window arrangements](https://saemeon.github.io/CommandLayer.spoon2/plugin-windows.html#all-windows-at-once), which name the displays of this Mac and the titles of its windows |
| `tasks.json`, `snippets/`, `profiles/`, `sites/`, `templates/` and `plugins/` | `settings.schema.json` and `tasks.schema.json`: the launcher writes them anew when it loads |
| | Which [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) is active |
| | [Keys and tokens](#keys-and-tokens), in the Keychain. Set them on each Mac |
| | The [permissions](../start/install.md#permissions) of macOS, the right-click menu, and the folders whose tasks you allowed |

The launcher writes the files at the right into the same folder, so name them in `.gitignore`:

```
state.json
arrangements.json
settings.schema.json
tasks.schema.json
```

The programs that plugins call, and other Spoons, have to be on each Mac too. A favorite or a key for a file or a folder holds its full path, so it works only where that path exists.

**A setting that differs by Mac.** Make a [profile](https://saemeon.github.io/CommandLayer.spoon2/plugin-profiles.html) for that Mac. For one setting only, a small plugin in `plugins/` can give another default. This one, saved as `plugins/mac.js`, does so on a Mac with the file `~/.work-mac`, which you make there and keep out of the repository:

```js
module.exports = (cl) => ({
    name: "mac",
    configurationDefaults: cl.host.fs.exists("~/.work-mac") ? { "quickOpen.screen": "mouse" } : {},
})
```

A value in `settings.json` wins over this default, so leave the setting out there.

**A key that differs by Mac.** The context key `hostName` is the name of the Mac in its Sharing settings, and works in every [`when`](keys.md), such as `"when": "hostName == 'Work Mac'"`. The name is read when it is first needed, so a key with `"global": true` does nothing the first time you press it after a reload.
