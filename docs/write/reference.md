# Plugin reference

This page lists every field of a plugin, every member of `cl` and the host services that plugins use. The kernel is the core of the launcher, `core/kernel.js`. To learn how to write a plugin, start with [Write a plugin](plugin.md). `plugins/apps.js`, with its test `tests/apps.test.js`, is a good one to read beside this page. Where this page and `core/kernel.js` differ, the code is right and this page has a mistake: please [report it](https://github.com/saemeon/CommandLayer.spoon2/issues).

## Plugin file

`plugins/<name>.js` exports `(cl) => declaration`. A field the kernel does not know, in the
declaration or in a command, an argument, a source or a picker, is shown as a problem: put the
parts of a helper's result in by name, not with `...`. A helper the tests need is added with
`module.exports = Object.assign(plugin, { helper })`. A shipped plugin never touches `hs`; it
reaches the world through `cl`. A user's own may call `hs`.

| Field | Meaning |
|---|---|
| `name` | The plugin's name. Every command id and source name is `name` or starts with `name.`. |
| `configuration` | `{ "<key>": declaration }`; the setting is `"<name>.<key>"`. See [Settings of a plugin](#settings-of-a-plugin). |
| `configurationDefaults` | `{ "<setting>": value }`: another default for a declared setting. With `"<name>.enabled": false` for itself, a plugin ships switched off and is not loaded until the user switches it on. |
| `endedSettings` | `{ "<setting>": "what took its place" }`: a setting that there was. A user who still has it reads the text as a problem. |
| `files` | `{ "<key>": { file, path, title, schema, isReadOnly, shownWith, … } }`: a list or an object that the user keeps in a file of its own, such as `tasks.json`, with the same words of JSON Schema as a setting. The settings window draws it on the plugin's page and writes it there, at `path` in `file`. `schema` names a file that the launcher writes for an editor, beside a file that there is. With `isReadOnly` it is only shown, and `file` can be anywhere; `shownWith` names a setting that has to be on. The plugin reads the file itself. |
| `needed` | `true` for a plugin that cannot be off, as the launcher or its settings could not be opened without it. It has no `"<name>.enabled"`. |
| `typedKind` | The kind of item that typed text is, for `quickOpen.sendText`. `workbench` says `"text"`, and the first plugin with one counts. |
| `kinds` | `{ "<kind>": "<other kind>" }`: an item of this kind also counts as the other one, such as `{ project: "folder" }`, so a command with `kind: "folder"` takes a project. The item needs the fields of both kinds: `path` for a file or folder, `url` for a link, `text` for a text. It goes one step, not further. In `when`, `viewItem` stays the item's own kind. Under `cmd+k` the commands for its own kind come first, and take the place of one with the same title for the other kind. |
| `commands` | A list of commands. |
| `sources` | `{ "<name>": source }`. |
| `displayName`, `description` | Its name for a user and a few sentences on what it does and which tool does the work, for the settings window and the schema. |
| `categories` | A list of texts, such as `["Text"]`, the main one first. The settings window and the pages group the plugins by it. The shipped ones are in `tools/generate-pages.js`. |
| `permissions` | `{ "<permission of macOS>": "what it is for" }`. |
| `privacy` | What leaves the Mac, and where it goes. Left out when nothing does. |
| `version` | Its own, such as `"0.1.0"`. The settings window shows it. A shipped plugin has to have one, and a change to its code raises it (`npm run versions` checks that). |
| `author` | Who wrote it, when it is not the launcher's author. |
| `pickers` | A list of pickers. |
| `panel` | A state that is shown and changed. See [Panel](#panel). |
| `keybindings` | `{ key, command, args, when, global }` entries, shipped defaults. |
| `context` | `{ key: getter }` or `{ key: { get, when, item, title, command, args, hint, instant } }`. The last five are for `requires`: what to call the key, the command that changes what it reports, its arguments, what the user can do themself, and `instant: true` when `get` answers at once, without a promise. |
| `links` | `{ "<word>": "https://…" }`: the pages of the tools its texts name. The settings window makes the word a link where it is first. |
| `requires` | A list of conditions that every command of the plugin has, such as `["ripgrepInstalled"]`. See [What a command requires](#what-a-command-requires). |
| `presenters` | `{ "<name>": presenter }`, see [Presenter](#presenter). A second one with the same name takes the place of the first and is shown as a problem, unless it has `replaces: true`; the same holds for a ranker and a picker. The plugin of the one the kernel falls back on has no switch. |
| `rankers` | `{ "<name>": ranker }`, see [Ranker](#ranker). Experimental. |
| `presets` | `[{ title, settings: { "<key>": value } }]`: settings that go together. The settings window shows them as a table, where a button sets a row. |
| `previews` | `{ "<kind>": (row) => content }`: what is in a row of that kind, or a promise of it: `{ text }`, `{ image: path }` or `{ icon }`; nothing for no preview. Experimental, asked for only while `quickOpen.preview` is on. |
| `iconThemes` | `{ "<name>": (icon) => icon or undefined }`, see [Icons](#icons). |
| `theme` | `() => theme`: which theme the launcher has, as a name, `{ dark, light }` or `{ extends, colors }`. `richchooser` brings it from its settings. The first plugin with one keeps it, and a second is shown as a problem. |
| `picked` | `({ command, args, row }) => {}`: called when a picked row runs a command, with every argument known, just before it runs. Not for keys, nor for `cl.executeCommand`. |
| `running` | `(count) => {}`: called when a command with a title begins to take its time, and when it is done. `count` is how many run now, and `cl.getRunning()` names them. |
| `dispose` | Called when the plugin is unloaded (a reload, a stop). |

## What a command requires

`requires` of a command is a list of conditions over context keys (`core/requires.js`). The setting `<command>.requires` stands for what the plugin declares, as each user has a network and devices of their own. The kernel makes them true after the arguments are known and before `run`, however the command is run. When one cannot be met, the command does not run, and neither do the steps after it in `runCommands`.

A context key reports, and a command acts, as in VS Code. So a key has no setter: it names the command that changes it. `key` runs that command with the key's `args`; `key == 'text'` adds the text of the condition as the argument `value`, which the command has to have. `a && b` is two conditions. The key has to report the same word as the command takes. Any other condition is only checked. The key is read anew before, and every second after, until the condition holds or 30 seconds are over. A key with no value after five seconds is not met, also under `!`. Two commands that change one key do it one after the other; when both want the same and the first fails, the second fails with it. After a wait, all conditions are looked at once more.

The command that changes a key meets its own conditions first, without those on keys that are being changed already, so that no circle arises. Its `when` is not looked at. What it says when it fails reaches the user once, with the name of the key. A command that waits and is picked again still runs once, and it counts as used only when it runs.

A program is a context key too:

```js
context: { ripgrepInstalled: { title: "ripgrep", instant: true, get: () => cl.host.hasProgram("rg"), hint: "brew install ripgrep" } },
requires: ["ripgrepInstalled"],
```

A condition whose keys are all `instant`, with no `command`, is judged while a list is drawn. A command for which it does not hold comes last and says what it needs. It is judged again when the command runs, before any argument is asked for, and the user reads the `hint`. The launcher reads such a key once for each opening. `requires` of a plugin comes before that of its command, and no setting takes it away. An instant key with a `hint` that the plugin declares and does not require is shown in the settings window as something it can use.

## Settings of a plugin

A setting is declared once, in `configuration`, and read with `cl.setting("<key>")`. Four things come from the declaration, and nothing else knows the setting:

1. the check of `settings.json` when it is loaded (`core/schema.js`)
2. the page of the plugin in the settings window, with a control for each setting
3. the check of a change made there, by the same code as the file
4. `settings.schema.json`, with which an editor completes and checks the file

The words are those of JSON Schema with VS Code's additions. Only `type` is needed. What the window draws:

| Declaration | Control |
|---|---|
| `type: "boolean"` | a switch |
| `type: "string"` | a text field; with `editPresentation: "multilineText"` a larger one |
| `type: ["string", "array"]` with `isLines: true` | a text field, where a text with several lines is written as a list with one text for each |
| `type: "string"` with `secret: true` | whether it is set, with buttons to set and remove it. See [Secret settings](#secret-settings) |
| `type: "number"` or `"integer"` | a number field; with `null` in a list of types it can be empty |
| `enum` | a menu; `enumItemLabels` name the choices, `enumDescriptions` say what each does. With `enumPicture(choice, appearance)` the settings window shows each as a picture: return the address of an image for `"light"` or `"dark"`, or `null` |
| `format: "color-hex"` | a colour field with its opacity |
| `format: "command"` | a search for a command; the value is its id |
| `format: "when"` | a text field, with a menu of the context keys |
| `type: "array"`, `items` with a plain `type` | the values as rows, and a field for one more; with an `enum` in `items` a menu |
| `type: "array"`, `items` with `properties` | an entry as a row that opens into a form; the first property is its name. When that one is an `enum`, a menu adds an entry |
| `type: "array"`, `items: { format: "command" }` | a list of commands in an order, each found by a search. With `properties` in `items` an entry can be `{ command, title, args }`; `lines: true` allows `"-"` between them |
| `type: "object"` with `properties` | each property as a setting of its own |
| `type: "object"` with `additionalProperties` | names of the user's own, each with its value or its form |
| anything else | the value, and a button that opens the file |

What limits a value: `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `multipleOf`, `minLength`, `maxLength`, `pattern` with `patternErrorMessage`, `required`, `additionalProperties: false`, `minItems`, `maxItems`, `uniqueItems`, and every `format` that VS Code checks (`uri`, `date`, `time`, `email`, `regex`, …).

What says more to a user: `description`, one or two sentences on what the setting does; `order`, where what has one comes first; `deprecationMessage`, shown when the file has the setting, which is hidden otherwise. A setting of the kernel itself has a `category`, its page in the settings window; a plugin's settings are on the page of the plugin, and one with a `category` (`General`, `Search`, `Appearance` or `Keybindings`) is on that page too while the plugin is on. Another `category`, such as `Voice`, is a page beside these, which shows the page of the plugin once what the plugin `requires` is there.

- The name in the window is made from the key: `cloneRoots` is `Clone Roots`. There is no field for another name.
- `default` is what `cl.setting` gives while the file says nothing. One that does not fit its own declaration is a problem of the plugin.
- A wrong property in the file is left out, and so is a wrong entry of a list as a whole. A plugin reads only values that fit and checks nothing itself.
- A word that is not known here still reaches the schema for an editor.
- Every plugin has the setting `"<name>.enabled"`, unless it says `needed: true`.
- Settings apply at once: read one when it is used, not when the plugin loads.

### Secret settings

`token: { type: "string", secret: true, description: "…" }` is a setting whose value is in the macOS Keychain and in no file. `plugins/todoist.js` uses one, through `lib/account.js`.

- The kernel adds the commands `<plugin>.setToken`, `Set Token…`, and `<plugin>.removeToken`, `Remove Token`, named after the key. A plugin that has a command with such an id is shown as a problem.
- The plugin reads it with `await cl.secrets.get("token")` when it needs it, and gets `undefined` while it is not set. `cl.setting` never gives it.
- A value in `settings.json` is shown as a problem that does not repeat it, and the schema for an editor allows none. A file that does not parse is reported without the text at which it stopped.
- It is a setting of its own: a secret inside a list or an object, with another type or with a `default`, is a problem of the plugin.
- `host.secrets` keeps it with `hs.keychain`, under the service `CommandLayer` and the account `<plugin>.<key>`. macOS's own dialog asks for it (`display dialog … with hidden answer`), and the value comes back as the output of `osascript`, never as an argument.
- This hides it from other apps, from files and from the screen, not from code: every Spoon and plugin that is loaded can read what Hammerspoon keeps in the Keychain. `cl.secrets` gives a plugin its own settings only, which is order and not protection.

A setting with a list of entries (`plugins/quicklinks.js` is a real one):

```js
configuration: {
    links: {
        type: "array", default: [], description: "Your own links.",
        items: {
            type: "object", required: ["title", "url"], additionalProperties: false,
            properties: {
                title: { type: "string", description: "The name of the row." },
                url: { type: "string", format: "uri", description: "Its address." },
            },
        },
    },
},
```

How the window works: the plugin `settingswindow` collects what is declared and what the files say into one object (`state()`), and the page `pages/settings.html` draws it. A change goes back as a message such as `{ do: "set", key, value }`. The plugin checks it, `lib/jsoncedit.js` writes only that value into the text of the file, and the launcher loads the file as after any other save. A value that is the default is taken out of the file. A change is refused, with the reason, when the file has a mistake or is newer than what the page shows. The fields of a list are declared in `core/pickers.js` in the same words and drawn by the same controls.

## `cl`

| Member | Meaning |
|---|---|
| `cl.exec(command, args, { cwd, input, signal, env })` | Runs a program. Resolves with `{ code, stdout, stderr }` and never rejects. A name without `/` is found on the PATH with Homebrew's folders. |
| `cl.setting(key)` | The plugin's own setting, or `"<other>.<key>"`. Read it when used: while a plugin loads it gives nothing. |
| `cl.secrets.get(key)` | A promise of the plugin's own secret setting, or of `undefined`. Rejects for a setting that is not declared as secret, and when the Keychain cannot be read. |
| `cl.invalidate(source)` | The source's rows changed; an open picker that shows it asks again. Without a name, every source of the plugin. |
| `cl.executeCommand(id, args)` | Runs a command; resolves with what `run` returned. |
| `cl.alert(text)`, `cl.log(level, text)` | An alert on screen; a line in the console (`"error"` or `"info"`), with the plugin's name before the text. |
| `cl.setContext(key, value)` | Sets a context key that has no getter. Set its first value when the plugin loads: a condition of a global key that names an unknown context key is shown as a mistake. |
| `cl.contextValue(ctx, key)` | A promise of a context key's value, for a `run` that reads a key whose getter takes time. `ctx[key]` gives `undefined` while it is pending. |
| `cl.theme()` | The theme of the launcher, `{ extends, colors }`: what the plugin with `theme` says, `Amber` without one, and over it the colours of `quickOpen.style` in the words of a theme (`core/theme.js`). It is the same as `view.theme`, so whoever follows it has the colours of the list. Read it when something opens. |
| `cl.problem(message)` | Reports a mistake in a user's file; shown with the others. |
| `cl.getCommands()`, `cl.getPickers()`, `cl.getSources()`, `cl.getPlugins()`, `cl.getPluginSource()`, `cl.getKeybindings()`, `cl.getRemovedKeybindings()`, `cl.getProblems()`, `cl.isOpen()` | What is registered now. `getCommands` and `getPickers` give the whole declarations (a command's `prefix`, `title`, `when`, `icon`), pickers with the user's settings applied. `getPluginSource(name)` gives the text of a plugin's file, or `""`. `getPlugins` gives each plugin's `name`, `displayName`, `description`, `links`, `requires` (a list of `{ title, hint, met, optional }` for its instant keys, looked up at the call) its `pickers` as `{ name, prefix, title, description }`, and its `categories`, `permissions`, `privacy`, `author`, `version`, `presets` and `files` as declared, also when the plugin or a picker is off. |
| `cl.getRunning()` | The commands whose promise is pending, the newest last: `{ id, title, since, cancel }`. `since` is a time in milliseconds, and `cancel()` is there only for one that is `cancellable`. |
| `cl.explainKey(key, ctx)` | A promise of the entries of a key, and of the sequences that begin with it, the one that counts first at the top. Each is an entry as `getKeybindings` gives it, with `fails` (the conditions that are not true now), `depends` (those on a row or the open list) and, if it was taken away, `by`. `null` for what is no key. |
| `cl.getStates()`, `cl.readStates()`, `cl.ensure(clauses)` | Experimental. The context keys with a `command` or a `hint`: `{ key, title, command, args, hint, value, isChanging }`, where `value` is what was read last; reads them all; and makes conditions true, resolving with whether they are. |
| `cl.getConfiguration()` | Every setting by key, those of plugins that are off too: `{ key, value, modified, type, default, enum, description }`. `modified`: `settings.json` sets it. |
| `cl.getPresenters()` | What can draw a list: `{ name, plugin, isActive, picture(appearance) }`, `picture` only where the presenter has it. |
| `cl.getRows(source)` | A promise of the rows a `"list"` source gives now, before any `when` is read. |
| `cl.getContextKeys()` | The names of the context keys, without those of a row (`item`). Read a value with `cl.contextValue(ctx, key)`. |
| `cl.getPerformance()`, `cl.resetPerformance()` | How long each source and context key took: `{ name, count, total, max, last, median, p90 }` in milliseconds, the longest `max` first. |
| `cl.getLogLevels()`, `cl.getLogLevel()`, `cl.setLogLevel(level)` | How much reaches the console: `off`, `error` or `info`. Until Hammerspoon 2 reloads. |
| `cl.host` | The host's services, below. |

## Host services

`host/index.js` and one file per service in `host/services/`, each `(host) => ({ name: service })`.
A service returns plain data, never an `hs` object. A plugin that needs more adds a file there,
checks every `hs.*` call against `types/hammerspoon.d.ts`, and gives the tests a fake through
`setup(plugins, { services })`.

| Service | Meaning |
|---|---|
| `host.exec`, `host.alert`, `host.log`, `host.now()` | As on `cl`. |
| `host.home`, `host.expand(path)` | The home folder; `~` expanded. |
| `host.version` | The version of the Spoon. |
| `host.entryKeys()` | The keys that `init.js` gives the launcher, as a list. It is empty if the key is in the keybindings. |
| `host.presenter`, `host.presenters` | The chooser of Hammerspoon, and by name what else can draw a list: `richChooser`, `grid` and `keyPanel`. The plugins of the same names bring them as [presenters](#presenter). |
| `host.fs.read(path)`, `.readBytes`, `.exists`, `.isDirectory`, `.list`, `.modified` | Files, synchronous. `read` gives the text, and `null` for a missing file. `readBytes` gives a `Uint8Array` in the same way. A symbolic link is followed. |
| `host.userDir()`, `host.readUserFile(name)`, `host.writeUserFile(name, text)`, `host.userPath(name)` | The user's folder. `settings.json`, `keybindings.json`, `tasks.json` and `snippets/` are those of the active profile; `userPath` gives the full path. With `""` as a last argument, `readUserFile` and `writeUserFile` use the default profile. |
| `host.userName(name, profile)` | Where a file is, from the user's folder: `profiles/Work/settings.json`, or `settings.json` if the profile has none of its own. Without `profile` it is the active one. |
| `host.profiles.list()`, `.current()`, `.has(name, part)`, `.about(name)`, `.set(name)`, `.exists(name)`, `.write(name, file, text)`, `.trash(name)` | The profiles by name; `""` is the default one. `has` says whether one has a file such as `tasks.json` of its own, and `about` gives its `profile.json` as `{ value, error }`. `set` takes effect at the next load. |
| `host.open(target, { bundle, application, reveal, text })` | `/usr/bin/open`; `target` is a path, a URL or a list. Resolves with `{ code, stdout, stderr }`. |
| `host.hasProgram(name)` | Whether a program of this name is there, also in Homebrew's folders. It answers at once, so it fits a context key with `instant: true`. |
| `host.calendar.events(from, to)`, `.remind(title, due)`, `.reminders()`, `.complete(id)` | Events and reminders. Times are in milliseconds. All throw without the permission. |
| `host.pages.write(name, text)` | Writes a page for the browser into the temporary folder and gives its path, or `null`. |
| `host.systemKeyStroke(key)` | Presses a media key, such as play or volume up. |
| `host.clipboard.read()`, `.write(text)`, `.writePrivate(text)`, `.lend(text)`, `.writeFiles(paths)`, `.writeForms(forms)`, `.writeData(base64, type)`, `.readHTML()` | The clipboard as text, and files as Finder copies them. `writePrivate` sets the marker of nspasteboard.org, and the context key `clipboard` is unset for it. `lend` does the same for one paste, and gives the function that puts back what was there, unless something else was copied since. `writeForms` writes one copy in several forms, `{ type: text }`, and `writeData` bytes such as a picture. `readHTML` gives the formatted form or `null`; ask the context key `clipboard` first, which is unset for a private copy. |
| `host.network.localAddress()` | The IP address on the interface that leads to the internet, or `null`. |
| `host.ejectable()` | `{ path, name, isLocal, size }` of each volume that can be ejected. |
| `host.notifications.close()` | Closes the notifications on screen through accessibility, by their action Close or Clear All only, and answers `{ closed, left }`. |
| `host.largeType.show(text)`, `.hide()` | A text in large letters over the screen, until a click or escape. |
| `host.applications.running()`, `.frontmost()` | `{ id, name, pid, path, hidden }`; `id` is the bundle id. |
| `host.applications.launchOrFocus(id)`, `.hide(id)`, `.quit(id)`, `.forceQuit(id)`, `.isRunning(id)` | By bundle id. |
| `host.applications.bringToFront(name)` | For a program without a bundle id, such as `qlmanage`, which opens behind the window in front. `true` once it is in front, so ask again until then. |
| `host.env(name)`, `host.keyStroke(modifiers, key)`, `host.lockScreen()` | An environment variable of the app; a key pressed in the app that has focus; the lock. |
| `host.windows.list(source)`, `.focused()` | `{ id, title, app, appId, minimized, frame, screen, display }`; `screen` is the usable area of the window's screen, and `display` its `{ id, name }`. The source `recent` (default) has minimised windows and other Spaces, last used first. `focused` is null for Finder's desktop. |
| `host.windows.get(id)` | The same for one window as it is now, `null` when it is gone. |
| `host.windows.isFullScreen(id)` | Whether a window is in full screen. |
| `host.windows.displays()` | The connected displays as `{ id, name, screen }`. |
| `host.windows.remember(id, place)`, `.remembered(id)` | Where a window was, for Restore: the last 200, in memory, kept over a reload of the files. |
| `host.windows.observe()`, `.unobserve()` | Lets `recent` know who gets focus. |
| `host.power.prevent(display)`, `.allow()` | Holds the Mac awake through Hammerspoon. `.remember(until)`, `.forget()` and `.remembered()` carry it over a reload of the config. |
| `host.heldModifiers()` | The modifier keys that are down now. |
| `host.windows.focus(id)`, `.close`, `.minimize`, `.unminimize`, `.toggleFullScreen`, `.setFrame(id, frame, seconds)`, `.moveToNextScreen` | By window id. |
| `host.menus.items(id)`, `.activate(id)`, `.select(id, path)` | An app's menu tree as `{ title, enabled, shortcut, items }`, without separators; `items` blocks while the app answers. |
| `host.spoons.list()`, `.run(name, action)`, `.call(name, method, args)` | The loaded Spoons as `{ name, actions: [{ name, message }] }`; `run` and `call` answer `{ found, value, error }`. `.texts(name, property)` gives the texts a Spoon holds by name as `{ name, text }`, without `text` for one that a function gives; `.text(name, property, key)` answers like `call` and calls that function. `.properties()` gives the texts, numbers and switches of each Spoon, and `.setProperty(name, property, value)` changes one. |
| `host.permissions.list()`, `.granted(id)`, `.request(id)` | What macOS lets Hammerspoon do, as `{ id, title, description, granted }`; no `granted` where macOS does not tell. `granted(id)` answers for one, with `undefined` there. The title of `accessibility` is the name that this version of macOS gives it. |
| `host.settingsWindow`, `host.welcomeWindow`, `host.formWindow` | A window with a page of `pages/`: `connect(handler)`, `disconnect(handler)`, `open(closed)`, `close()`. The page sends JSON to the handler. |
| `host.secrets.get(key)`, `.keys()`, `.ask(key, title, description)`, `.askOnce(title, description)`, `.delete(key)` | Secret settings by `<plugin>.<key>`. `get` is a promise, `keys` names those that are set, `ask` shows the dialog and resolves with whether one was saved. `askOnce` shows it for something that is kept nowhere, and resolves with what was typed, or `null`. A plugin uses `cl.secrets`; this is for the kernel and the settings window. |
| `host.openers(target)` | The apps that open a path or URL as `{ path, name, isDefault }`. |
| `host.selection.read()` | The text selected in the app in front, through macOS's accessibility interface; `null` for none, a password field or while Secure Input is on. |
| `host.openDocument()` | The path of the file in the window in front, which its app gives as `AXDocument`; `null` for none, a folder, a web address, or an app that does not answer within 0.1 seconds. |
| `host.fileDialog.isOpen()`, `.pathField()`, `.type(text)` | Whether an Open or Save dialog of macOS is in front; the text in its field Go to the Folder, `null` while that field has no focus; types a text where the focus is. |
| `host.ambient.clipboardText(privateTypes)`, `.clipboardContent(privateTypes)`, `.online()`, `.stopWatching()` | The clipboard as text, `null` for a private copy, whose text is never read; the same as `{ kind, text }`, where `kind` is `text`, `private`, `files`, `other`, `empty` or `changing` (another copy came in between); whether there is a route to the internet, a promise until macOS has reported once. |
| `host.secureInput()` | `{ app }` while Secure Input is on, else `null`. Ask it at the moment of a key press: the context key keeps its first value for the whole open. |
| `host.webview.open(page)`, `.close()` | One window with a web page, which gets no way to call Hammerspoon; `false` before macOS 26. |
| `host.urlEvents.bind(name, fn)`, `.unbind(name)` | `hammerspoon2://<name>?…` URLs; `fn` gets the decoded fields. |
| `host.trust.has(name, text)`, `.add(name, text)` | What the user said yes to, for a text as it was then. |
| `host.bluetooth.powered()`, `.list()`, `.connect(address)`, `.disconnect(address)` | The paired devices as `{ name, address, connected, battery, type }`; the last two reject with the reason. |
| `host.displays.list()`, `.modes(id)`, `.setMode(id, mode)`, `.setBrightness(id, share)`, `.setMain(id)` | The displays as `{ id, name, main, mode, brightness }`, a mode as `{ width, height, scale, frequency }`; `brightness` is from 0 to 1, `null` when macOS cannot change it. The last three answer whether it worked. |
| `host.layouts.list()`, `.select(layout)` | The keyboard layouts and input methods as `{ name, method, current }`. |
| `host.sharing.send(service, { paths, url, text })` | Opens the window of `airdrop` or `mail` (a new message) for one of the three; AirDrop gets a text as a file. Rejects with the reason. |
| `host.translation.status(from, to)`, `.translate(text, from, to)` | macOS's own translation; `"installed"`, `"supported"` (not downloaded) or `"unsupported"`. |
| `host.quickActions.add(event)` | Writes the two Quick Actions of the right-click menu, which open `hammerspoon2://<event>`; answers what went wrong, or null. |
| `host.audio.outputs()`, `.inputs()`, `.setOutput(uid)`, `.setInput(uid)`, `.setVolume(share)`, `.inputMuted(uid)`, `.setInputMuted(uid, muted)` | The sound devices as `{ uid, name, current }`, and what can be done to one. |
| `host.spaces.list()`, `.goTo(id)`, `.add(…)`, `.remove(id)`, `.missionControl()`, `.appExpose()`, `.showDesktop()` | The desktops and fullscreen apps of each screen. Going to, adding and removing one opens Mission Control for a moment, and rejects with the reason when macOS did not do it. |
| `host.menubar.show({ symbol, tooltip, entries })`, `.hide()` | One item in the menu bar, with a menu that is made each time it opens. |
| `host.hammerspoon.info()`, `.reload()`, `.openConsole()`, `.onRelaunch(fn)` | Hammerspoon itself: `{ id, name, configDir }`, its reload and its console. |
| `host.sleep()`, `.startScreenSaver()`, `.isDark()`, `.defaultBrowser()`, `.iconUrl(icon)` | The Mac sleeps or shows its screen saver; whether dark mode is on; the bundle id of the default browser; the image of an icon as an address, for a page. |
| `host.after(seconds, fn)` | A timer. |
| `host.restart()` | Reads the files and loads every plugin again. |

## Row

Every row is an item. `label` is required.

| Field | Meaning |
|---|---|
| `label`, `description` | The two lines of the row. |
| `kind`, `id` | What the item is and which one. History is kept under `kind:id`; `key` replaces that. Rows without both are told apart by their label, so two with the same label are shown as one. |
| `command`, `args` | What picking the row runs. The row itself is given to the first argument of the command that takes its kind. |
| `picker` | A picker that picking the row opens, with the row as its item. |
| `keywords` | Texts matched beside the label (the first 400 characters in all). The description is never matched. |
| `icon` | `{ app: bundleId }`, `{ file: path }`, `{ fileType: uti }`, `{ symbol: sfSymbolName }`, `{ path: imageFile }` or `{ font: name, glyph: text }`. |
| `sent` | A text for the first argument of the command that takes one, as if the user had typed it. |
| `alwaysShow` | Kept whatever is typed, after the matching rows. |
| `completion` | What the text typed for its source can be completed to, such as `~/Documents/` for `~/Doc`. Tab does it, if the text begins the same. |
| `first` | On a row of a `search` source: above the matching rows, for a row the user asked for by its prefix. |
| `enabled: false` | Shown faded; picking it does nothing, and the key of a command does not take it. |
| `after` | In place of the `after` of its command, for this row. |
| `mnemonic`, `repeat` | For a presenter with keys: the letter that picks the row, and `true` if a held key picks it again. |
| `keys` | The first keys of a [key sequence](../configure/keys.md#key-sequences). Picking the row shows what can follow them. |
| `when` | The row is shown only while the clause holds. |
| `section` | A heading for this row and those after it with the same one. The sections keep the order the source gives them, and the ranker orders the rows inside one. Ordered by what is typed, the rows have none. A picker's `sections` set it too. The chooser draws no headings and names the section on its first row; another presenter can draw them. |
| `value` | In a question: the answer, in place of the row. |
| any other field | Stays on the item: `path`, `url`, `pid`. A `when` clause reads it by name. |

A row whose own pick must leave nothing behind has the command `quickOpen.acceptWithoutHistory` with
`{ row, text: "" }`, where `row` has the command that does the work and no private text. The ranker, the texts typed before and
`picked` are not told. Such a row cannot be a favourite or have a key, and `rerun` leaves out a command on it. `plugins/maccy.js` is the model.

## Command

| Field | Meaning |
|---|---|
| `id`, `title`, `category` | The palette row reads `Category: Title`. A command without a title is not in the palette or under `cmd+k`; a list that names it shows its id. `${query}` in the title is the typed text of a text command. |
| `description` | Optional: what it does, for its plugin's page, when the title does not say enough. |
| `icon` | An icon descriptor, drawn on the command's row in the palette, under `cmd+k` and as a text command. |
| `keywords` | Other words that find it, such as `["speech", "voice"]` for Start Dictation. The id always does, and so do the words in `core/synonyms.js`. |
| `first` | `true`: under `cmd+k` it comes before those without it. For what a user wrote themself. |
| `toggled` | A `when` clause that holds while what the command switches is on, as VS Code's `toggled`. The row then reads On or Off beside its key. A context key that answers with a promise fills in later, and the list does not wait. After the command ran, the keys are read anew. |
| `requires` | Experimental. A list of conditions that are made true before `run`, such as `["tailscaleOn"]`. See [What a command requires](#what-a-command-requires). |
| `palette: false` | Not in the palette (it is still offered on `cmd+k` and runs by id). |
| `when` | The command is offered only while the clause holds. A key or a call by id still runs it, so `run` checks what it needs. |
| `args` | `{ name: argument }`, asked in this order. |
| `confirm` | A text with `${arg.field}`, or `(values, ctx) => text or null`, which may be a promise. Asked last, Yes or No. |
| `after` | `"close"` (default: the launcher closes before `run`), `"stay"` (it stays, on the row that was picked) or `"back"` (one level up). With `"stay"` and `"back"` the launcher does not wait for a slow `run`: it takes the next key, and the command calls `cl.invalidate` when its rows changed. `cl.executeCommand` always waits. |
| `released` | Called without arguments when the key that ran the command is let go, for one that lasts while a key is held, such as Speak a Command. Only for an entry with `global`. |
| `prefix` | A text command's own prefix: typing it shows the command alone with the rest as its text. |
| `run(values, ctx, signal)` | May return a promise. An exception is one alert. What it returns is below. |
| `cancellable` | `true`: `run` ends when its `signal` aborts, so `Show Running Commands…` can stop it. Give the signal to `cl.exec`, which then ends the program, and say nothing once `signal.aborted` is true: the launcher says that it was stopped. |

What `run` returns, also as a promise, is one of these:

| Returned | What becomes of it |
|---|---|
| nothing | The command did its work. |
| `{ code, stdout, stderr }` | As `cl.exec` gives it. A `code` other than 0 is a failure: `runCommands` stops there, and a requirement is not met. |
| an item: an object with a `kind` | In `runCommands` the next command gets it, as if it had been picked: its first argument that takes the item and that the step does not name. |
| another value | Only for who called: `cl.executeCommand` resolves with what was returned, whichever of these it is. |

An item of a kind that the next command does not take is left aside. One of the right kind that its `when` refuses stops
the sequence, as nothing else is taken in its place. Only the next command gets it. A command that gives an item returns
a `code` when it fails, such as `{ code: 1 }`: after a return of nothing the next command would take what is in front.

A text command is a command with an argument that has `text: true`. The palette offers it
with what is typed as its text; a picker with `textCommands: "fallback"` (the root) offers
every text command when nothing else matches; with a `prefix`, typing the prefix shows the
command alone. `plugins/brew.js` is the model.

## Argument

| Field | Meaning |
|---|---|
| `kind` | The item kind it takes, or a list of kinds. It decides what is offered and asked; a value given by id (a key's `args`, a call) is not checked against it, so `run` checks what it needs. |
| `when` | A clause over the item: `viewItem` is its kind, its fields are keys, item context keys are computed for it. |
| `pick` | Where the question's rows come from: a source name, a picker name, or a list. Without it, an item argument asks every source whose `kinds` it takes. |
| `options` | Choices: values, rows, or `(values, ctx) => rows` or a promise of them. `values` holds the answers given before. Use `pick` when a source already has the rows. Rows with the same label and no `key` or `id` are one row, so give rows that can share a name a `key`. |
| `text: true` | Takes typed text. `validate(text, values)` returns a reason to refuse it. It has to answer at once: a promise counts as a reason. |
| `current`, `preferCurrent` | `current` names a context key holding an item or a value. It answers when the command runs by id (a key, a call); with `preferCurrent` also when picked from a list. It marks no row: to mark the option in use, give that row a `description`. |
| `optional` | Not asked when nothing gives it. So a command picked from a list never asks for a text that is `optional`; `run` gets `undefined`. |
| `canPickMany` | Takes several items or answers, as in VS Code's quick pick. `run`, `confirm` and the questions after it always get a list, also for one; an `optional` one that is left out stays `undefined`. Without it, the command is not offered for several. An item with `paths`, such as a selection in Finder, is one item of the list: `lib/paths.js` gives all paths. |
| `title`, `placeholder`, `empty` | The question's prompt, and the text when it has no rows. If the command asks several questions, the launcher adds its title and which one this is, such as `2/3`. |

## Source

| Field | Meaning |
|---|---|
| `mode` | `"list"`: asked once for each level with `""`, filtered by the kernel. `"search"`: asked on each keystroke with the text; its rows are shown as given, after the list rows. `"actions"`: asked for the actions of `given.item`, only of the `kinds` it names if it names any; it returns an array, joins no list, and a row may have a `when`. |
| `rows(query, ctx, signal, given)` | `given` is what is known where the rows are asked for: in a question, the answers before it by name (`given.repository`); in a picker a row opened, that row as `given.item`; else `{}`. Returns rows or a promise of rows. Return an array at once when you can: a promise shows `Searching…` first. Give a call that may hang a time limit of its own: until every source has answered, the list does not look for typing mistakes. `signal.aborted` and `signal.addEventListener("abort", fn)` say the call was cancelled. |
| `kinds` | The item kinds its rows carry, so a question for that kind asks this source. |
| `pickers` | The pickers it joins, by name. |
| `inFirstList` | `true`: it joins the list that the plugins set as `quickOpen.defaultPicker`, whatever its name. |
| `uses` | Context keys it reads, when it reads them after an `await`. Keys read before are tracked. |
| `delay` | For `"search"`: the seconds without a keystroke before it is asked. Without it, each keystroke asks and the call before is cancelled through `signal`. The rows of the text before stay for half a second after it is asked, and go at once when the field is empty. |

## Picker

The fields a user can set are declared once, in `core/pickers.js`: the schema of `settings.json`, the checks and the settings window come from it.

| Field | Meaning |
|---|---|
| `name`, `title`, `placeholder`, `empty` | Its name, and what the field shows. |
| `description` | One sentence on what it shows, for the settings window. |
| `prefix` | Typing it in the first list switches to this picker; a word carries its space (`"context "`). Shipped plugins declare none but `>`, `?`, `<` and `context `: a word takes searches away from the first list, so it is the user's choice. |
| `replaces` | `true` when it takes the place of another plugin's picker with the same name on purpose. |
| `keywords` | Other words that find the picker in the first list and in the help. |
| `palette: false` | Only a command opens it: it is in neither the first list nor the help. |
| `sources` | Source names, beside the sources that name the picker. The kernel's own source `commands` is the palette. |
| `commands` | A view: the commands it shows, in this order. Each is an id, or `{ command, args, title, icon, mnemonic, after, repeat, when }`, where all but `command` change how it is shown or run here. A command keeps its own name and icon, and its own `when` must hold too. `{ picker, title, icon, mnemonic, when }` leads to another picker; back from there comes to this one. In a list of the user's own a name that does not exist is a problem; in a shipped one the entry is left out, as its plugin may be off. |
| `presenter` | The presenter that draws it, `"keyPanel"` for the host's key panel. Without one the launcher's own. Typing the picker's prefix goes on in the list. |
| `without` | What the list leaves out, by name: a source, also one that names this list itself, a command, or a picker its rows lead to. The command keeps its keys and stays in other lists. |
| `sections` | `[{ source, limit, title, when }]`: with nothing typed, the first rows of each source, then the rest. A section whose `when` does not hold is left out, and its rows are among the rest. |
| `textCommands: "fallback"` | When nothing matches, offer the commands that take text. |
| `order: "given"` | With nothing typed the rows keep the order the sources give, and use does not move them. Typed text filters and orders by match, and equal matches keep the order given. Without it rows are ordered by match and by use. A question that takes its rows from a picker (`pick`) does not take its `order`. |

`plugins/workbench.js` ships `root` (the default), `commands` (`>`), `recent` (`<`) and `home`
(a list whose rows lead to other pickers, opened by `workbench.showHome`). A source of things the user used names `recent` in its `pickers`.

A level that is shown again (after a command that stays, after the commands on a row, after a picker
it opened) takes up the row it was left on, and asks a source again when the source was
invalidated or a context key it read resolved meanwhile.

A picked row runs its `command` or opens its `picker`. A row with neither opens the commands on it,
when a command takes its kind; otherwise the pick does nothing.

`quickOpen.toggleSelectionMode` begins the selection mode of a list, or ends it and forgets what was selected. In it a pick selects the row or takes it out, and runs nothing. `escape` ends it too.
In a question with `canPickMany`, it selects the highlighted row and goes on to the next, as `quickOpen.toggleSelection` does. A pick is the answer there: what was selected, or the picked row. A question that takes a `text` has one answer.
`quickOpen.toggleSelection` selects the highlighted row, goes on to the next, and begins the mode. `quickOpen.selectAll` selects each row shown that can be selected. The context key `isSelecting` is true in it. A presenter with `keysOnly` has no such mode, and a question in it takes one answer.

Selected rows belong to the level and go with it. They stay while the text changes, until a command got them, and
they stand in the place of the highlighted row for `quickOpen.showActions`, for a key and for return with a modifier, which opens the
commands on them if it has no command of its own. A command has to take each of them, by its `when` too. A source with the mode `actions` is for one item and is not asked.
A row can be selected when a command takes several of it, or when the question does. In a command with `current`, several items that
it cannot take are refused as one is.

The picker's own controls are commands, for keybindings and for rows: `quickOpen` (with `{ picker, query }`),
`quickOpen.back`, `quickOpen.hide`, `quickOpen.showActions`, `quickOpen.sendText`, `quickOpen.toggleSelectionMode`, `quickOpen.toggleSelection`, `quickOpen.selectAll`, `quickOpen.selectNext`,
`quickOpen.selectPrevious`, `quickOpen.accept` (with `{ index }` the row at that place, counted from 0), `quickOpen.acceptInBackground` (picks the row, and the launcher stays), `quickOpen.acceptWithoutHistory` (picks it, and neither the ranker nor `picked` is told), `quickOpen.showRows`, `quickOpen.complete` (Tab's completion), `quickOpen.showPreviousInput` and
`quickOpen.clearInputHistory`, `quickOpen.resetRanking`. An arrow key bound to one of them is taken from the list only while its `when`
applies: the kernel names those keys to `host.onListKeys`. While the launcher is open, an entry
without `global` wins over a `global` entry of the same key. Those that act on the open list work only as a key or from a row: as a step of
`runCommands` they say so, and the steps after them do not run. `cl.executeCommand` does with one what its key does, and gives
true. While no list waits for a key it does nothing and gives false, such as before the `run` of a picked command has returned: to go back after that, say `after: "back"`.

## Presenter

| Member | Meaning |
|---|---|
| `show(view)` | Opens the picker, or draws a new level in the open one. |
| `update(view)` | Draws the open level again: other rows, another highlight. |
| `hide()` | Closes the picker and reports nothing. |
| `highlighted()` | The index of the highlighted row. |
| `onQuery(text)`, `onPick(index, modifiers)`, `onDismiss("escape" or "away")` | Set by the kernel while this presenter is active, `null` otherwise. The presenter calls them. |
| `onHighlight(index)` | Set by the kernel as well; called with the highlighted row, for a presenter with `preview`. |
| `preview(content)` | Optional: shows this beside the rows, without taking the focus; `null` takes it away. `hide()` does too. |
| `escape()` | Optional: closes as escape does, for a host whose escape key is a hotkey. |
| `displayName`, `keysOnly` | Optional: its name for a user, and whether it draws keys only, so it cannot be the launcher's own. |
| `listsOnly` | Optional: it draws only the lists that name it. Their questions go to the launcher's own presenter, and it is no choice for `quickOpen.presenter`. |
| `drawsKeys` | Optional: `true` when it draws the key of a row itself, from `keybinding`. |
| `drawsChecks` | Optional: `true` when it draws a checkbox for each row that has `picked`, and stays open when such a row is picked. Any other one closes itself for a pick, as always, and is shown again. |
| `drawsHint` | Optional: `true` when it can draw how the text goes on, and then the view has `hint`. |
| `ownsArrows` | Optional: `true` when the left and right arrow keys go through its rows, so the launcher does not take them. |
| `drawsFooter`, `onButton(id, index)` | Optional: `true` when it has a line below the rows, and then the view has `footer`. The kernel sets `onButton`; call it with the `id` of a clicked button and the highlighted row. |
| `picture(style, appearance, theme)` | Optional: how it looks with this style and theme in `"light"` or `"dark"`, as the address of an image, such as an SVG. It opens nothing. The settings window shows it on Appearance and on the page of its plugin. |
| `isAvailable()` | Optional: whether it can draw now, asked before each list. While it says no, the launcher's own presenter draws. |
| `style()` | Optional: its own settings, put over `quickOpen.style` in the view. |

`view` has these fields:

| Field | Meaning |
|---|---|
| `placeholder`, `query`, `selected`, `rows` | What the field shows, the text, the highlighted row and the rows. |
| `theme` | That of `cl.theme()`. |
| `selectQuery` | The text is from last time: select it, so that typing replaces it. |
| `screen` | The setting `quickOpen.screen`, when it is not the default. |
| `style` | The setting `quickOpen.style` without its mistakes, when it says something: colours as `#RRGGBB` or `#RRGGBBAA`, sizes in points (`core/style.js`). A presenter draws what it can of it. |
| `delay` | Draw after so many seconds, but take the keys at once. |
| `hint(index)` | For a presenter with `drawsHint`: the whole text that `tab` makes of the one in the field while that row is highlighted, or `null`. |
| `footer(index)` | `{ text, buttons: [{ id, label, keys }] }` for the line below the rows while that row is highlighted: the name of the list, how many rows are selected or which of several questions this is (`Create Branch 2/3`), what `return` and `cmd+return` do, and the key for the commands on the row. The keys are only to be drawn, as the kernel has them already. |
| `over` | For the commands on a row: the view they belong to, with that row in `selected`. A presenter that can leaves it on the screen and draws the commands small above it. It is still a level of its own: `escape` goes back to the list through `show`. |

A row of a view has these fields:

| Field | Meaning |
|---|---|
| `label`, `description`, `icon`, `enabled` | As in a [row](#row) of a source. |
| `kind`, `id` | When the row has them. |
| `section` | Its heading, drawn where it changes. |
| `positions` | The places in `label` of the letters that the text matched. |
| `picked` | Only in the selection mode: `true` for a selected row, `false` for another. Without `drawsChecks` a selected row has a ✓ in its description. |
| `keybinding` | The signs of its key, such as `["⇧", "⌘", "P"]`, for a presenter with `drawsKeys`. For another one the key is in the description. |
| `mnemonic`, `repeat` | The letter that picks the row, and whether a held key picks it again. For a presenter with keys. |
| `next` | What a pick does when it does not close the launcher: `"level"` leads to more rows, `"stay"` keeps these. |

The chooser ignores `kind`, `id`, `picked` and `positions`. The key panel takes no text sizes.

The hierarchy is in the pickers, not in the presenter: a pick can lead to more rows, and back
goes up. A list and a panel are two ways to show the same levels, so no presenter keeps a
hierarchy of its own.

A picker can name its presenter. It draws the picker also when its prefix is typed, unless it is for keys only: then the list goes on. The commands on a row, a question with a few fixed answers and Yes or No are
then drawn by it too; a question that searches or takes text goes to the list. The host brings three. `richChooser` is a searchable list, drawn by the Spoon RichChooser (`host/richchooser.js`). `grid` is the same with the rows as tiles in columns; the commands on a row lie over it as a list. `keyPanel` has tiles with an icon, a name, a state and a key. The Spoon KeyPanel draws them when
the user has loaded it; `host/keypanel.js` puts the view into its words. A row
without a `mnemonic` gets a free letter. It has the theme of the list. Backspace in a panel goes up a level, as escape does. Rows that cannot be picked are lines above the tiles.
While it is shown it takes every letter and digit, so a key without a tile does nothing.

Who owns which key: the presenter owns the keys inside its own window (typing, arrows,
return with or without modifiers, escape) and reports them. The chords of `keybindings.json`
reach the kernel through the host's hotkeys, whichever presenter is active. A presenter
filters nothing, orders nothing and adds no rows. `tests/kernel.test.js` ("presenters") has
the smallest one.

## Ranker

A ranker puts the rows in order. A plugin brings one with `rankers`, and the setting `quickOpen.ranker` chooses it. Without one, the better match comes first.

| Member of a ranker | Meaning |
|---|---|
| `rank(found, text)` | Returns the entries `{ row, key, score }` in order. They come with the best match first; `score` is 1 for the best, and 0 for all with no text. An entry may have a `section`, the heading of its row, as long as the rows of a section are together; a list whose rows have sections of their own keeps those. Called for every key typed, so it has to be quick. |
| `picked(key, text)` | Optional: a row was picked. `text` is empty when the row was not found by it. |
| `forget(key)` | Optional: forgets a row, or every row without a key. |
| `save()`, `load(saved)` | Optional: what the ranker keeps, as JSON. The kernel writes it to `state.json` under the ranker's name and never reads it. `load` gets `undefined` at first. |
| `displayName` | Optional: its name for a user. |

A ranker keeps its own numbers and has to bound them. It draws nothing and adds no rows: a row it leaves out comes last. One that
fails is shown as a problem. It is not asked about an untyped list with `order: "given"`, a view, or the rows that a search source returns.

## Context

A getter is `(ctx) => value` or a promise of one, computed at most once per open and only
when read. With `when`, it is computed only while the clause holds. A clause that leads back to its own key finds no value there. With `item: true` the
getter is `(ctx, item) => value`, computed per item for a clause about a row. Keys the kernel
sets: `viewItem`, `activePicker`, `hasQuery`, `hasPreviousInput`, `hasCompletion` (Tab can complete the text), `isCompact`, `isActions` (the list is the actions of a row), `isSelecting` (each row has a checkbox), `config.<plugin>.<key>`. All of them work for a key, a row and a section. Keys of `plugins/apps.js`:
`frontmostApp` (an app item), `frontmostAppID`, `frontmostAppName`, and the item key `appRunning`.

A getter that returns a promise gives `undefined` to another getter that reads it through
`ctx`. Two keys from one slow read share the promise in the plugin (`activeTab` in
`plugins/browser.js`).

## How a plugin gives to others

Item kinds, context keys and the arguments of the commands are on [the page of each plugin](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), under "For keys and plugins of your own".

### Commands as data

The setting `applescript.scripts` and the file `tasks.json` hold a user's own
commands, and a keybinding can name `shell.run` or `applescript.run` with its `args`. `${key}`
in them is a context key, filled by `lib/fill.js`: one quoted word in a shell text, a string
with its quotes in a script. An item stands for its `text`, `url` or `path`. `${date}`,
`${date+7d:DD.MM.YYYY}` and the modifiers `${key:/trim:/upcase}` are filled there too; a modifier
runs before the value is quoted or encoded. In a shell text a hole inside quotes, backticks, a
comment, a sum or a here-document is refused (`misplacedHole`), as the quoted word would end there
and the value could run. `fillWhole` is for a text that is of no use half filled: it says which key has no value.

### Questions

`${input:Question}` and `${pick:one,two}` ask in the launcher, once
each; a question that is left runs nothing. A plugin asks in the middle of its work the same way:
`cl.executeCommand("quickOpen.input", { placeholder, options, value })` resolves with the answer, or
with undefined. `options` may be a function that gives them later. Without `options` it takes a text, and `value` is the one that stands in the field at first. Asked while a list stays open (`after: "stay"`, `shift+return`), it stands over the
list, and the list comes back. While another command asks, it waits until that one has its answers.

### Several commands

`runCommands` with `{ commands: [id or { command, args }] }` runs several, one
after the other, and stops at one that fails, is left at a question, or returns a `code` other than 0. An item that
one returns goes to the next: `sips.resize`, `sips.convert`, `sips.rotate` and `files.compress` give the new file. A plugin whose rows come from a setting or a file follows
`plugins/applescript.js`: one command, and each row carries its `args`.

## Icons

A row's `icon` is `{ app: bundleID }`, `{ file: path }`, `{ fileType: uti }`,
`{ symbol: name }` (an SF Symbol), `{ path: imageFile }` or `{ font: name, glyph: text }`
(one glyph of an installed font). A command's `icon` is the same descriptor.

SF Symbol names are the one vocabulary: plugins and commands name SF Symbols, which come with
macOS. An icon theme is a plugin's function from an icon to another icon, or to nothing for
an icon it does not replace: `iconThemes: { "<name>": (icon) => icon or undefined }`. The
setting `quickOpen.iconTheme` names the one in use; with none, icons are drawn as they are.
The kernel puts the replaced icon into the new one as `fallback`, and the host draws the
fallback when it cannot draw the theme's (a kind it does not know, a font that is not
installed). A theme that is missing or throws is shown as a problem, and the icons stay.
`plugins/codicons.js` is the model: VS Code's codicons from the font `codicon.ttf`.

## Panel

`panel: { title, description, prefix, placeholder, root, icon, value, refresh, every, presenter, items }`
in a declaration. `title` is the plugin's `displayName` when it is left out; `root: true` puts a
row for the panel into the first list, with `value()` beside it. `get` answers at once, so the
plugin holds the state. Each item's command is `<name>.<id>`, stays open and is not in the
palette. `cl.invalidate()` draws an open panel again. A mistake in a panel is shown as a problem,
and leaves out the panel only.

| `type` | Fields | Rows |
|---|---|---|
| `status` | `label`, `get` | One line that cannot be picked. |
| `toggle` | `id`, `label`, `get`, `set` | Picking it changes it. |
| `choice` | `id`, `label`, `get`, `set`, `options` (may be a promise) | Picking it asks which. |
| `stepper` | `id`, `label`, `get`, `set`, `step`, `min`, `max` | One row up, one row down. |
| `action` | `id`, `label`, `run`, `value` | Picking it runs it. |
| `sub` | `id`, `label`, `value`, `items` | Opens a panel of its own; `value` is its state on this row. |
| `each` | `id`, `entries`, `label(entry)`, `value(entry)`, `key(entry)`, and `run(entry)` or `items`; `command(entry)`, `palette` | One row for each entry now. `command` can give `{ command, args }` that the pick runs in place of `run`. With `items`, a panel for the entry: its items get the entry as last argument. |
| `from` | `source` | The rows of another source in this place, with their own commands and live values, such as `wiim.panel` of the Spoon WiiM. A source that is not there gives none. |
| `group` | `label`, `items` | The items' rows, with the label before each value. |

`palette: { title, placeholder, empty, current, before }` in an `each` puts the command of each of
its items into the palette, with the argument `entry` that asks for the entry's key: `title` is
what an entry is, such as "Speaker", and `current` a context key with the key of the one to take.
`before(entry, id)` runs first and may return a promise; `false` stops the command.

Every item can have `confirm: (entry) => question`.
Every item takes `icon` and `mnemonic` (for a stepper a list of two; in an `each` a function of
the entry too); `presenter` and `icon` of the panel itself are its pickers' presenter and the
icon of its row in the root. Every item takes `when: (entry) => boolean`; its rows are there only while it holds. A panel's
pickers keep the order written. `refresh` reads the state from outside: it runs when the panel
opens, at most once a second, and every `every` seconds while the panel is shown; the panel
draws what it has and draws again when the read is done. A `set` or `run` may return a
promise: the panel stays open and takes keys meanwhile. `plugins/keepawake.js` is the model
for a small panel, `tests/fixtures/tv.js` for a live one.

Live rows, in one place:
- While a promise of rows is pending, the rows from before stay on screen and can be picked.
  A row that answers typed text therefore says what it answers (`plugins/calculator.js`).
- `cl.invalidate(name)` asks the source again only when a shown picker has it. A level a
  user returns to asks again if its source was invalidated meanwhile.
- Call `cl.invalidate` only when the rows changed. A source that calls it after every read
  never stops asking (`plugins/shortcuts.js` compares first).
- To read again on a timer, start the timer from `rows` and check `cl.isOpen()` when it
  fires (`plugins/processes.js`), or describe a `panel`.
- The kernel drops the rows of a cancelled call, so a test of a plugin's own `signal` check
  calls `rows` directly.

`lib/panel.js` can be called too, by a plugin that changes what comes out:
`panel(cl, { name, ...the fields above })` returns `{ commands, sources, pickers, changed }`, and
`panel.toggle({ … })` and its like write the `type`.

## Unlike in VS Code

Most names are those of VS Code and mean the same. These differ:

- `when` on a command decides only whether it is offered. A key or a call still runs it. In VS Code this is `enablement`, and it stops a key too.
- `description` of a row is its second line. In VS Code that is `detail`, and `description` stands beside the label.
- `validate` has to answer at once. `validateInput` of VS Code may return a promise.
- `quickOpen.preserveInput` is a number of seconds. In VS Code it is on or off.

## Tests

How to test a plugin is in [Contributing](contributing.md#tests).
