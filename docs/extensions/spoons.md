# Plugins and Spoons

Everything in the launcher comes from a plugin or a Spoon. A **plugin** is built in, and you switch it on or off. A **Spoon** is a separate add-on for Hammerspoon, which you load in your `init.js`. What Hammerspoon calls the actions of a Spoon are commands in the launcher. The page [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) lists them all.

## Switch a plugin on or off

Use the settings window, on the page Plugins, or write the name of the plugin into `settings.json`:

```json
"slack.enabled": true
```

### Plugins that are off

A few plugins that not many people need are switched off at first: IMDb, QR Code, Fortune, Do What I Say, Open and Save Dialogs, Todoist, Notion, Linear, Slack, VS Code Bridge and URL Handler. The start page ("Welcome") can switch them on too.

## Your editor, terminal and browser

Plugins that open a file, run a command line or open an address use these apps:

```json
"editor.application": "cursor",
"terminal.application": "wezterm",
"browser.application": "org.mozilla.firefox",
"browser.searchUrl": "https://www.google.com/search?q=%s"
```

- `editor.application`: the editor that opens files and folders: `code`, `cursor`, `zed` or `subl`. `auto` (default) takes the first one installed.
- `terminal.application`: the terminal that runs commands: `terminal` (default), `wezterm`, `kitty` or `alacritty`.
- `browser.application`: the bundle id of the browser that opens addresses. Empty, it is your default browser.
- `browser.searchUrl`: where "Search the Web" goes. `%s` is your text.

## Other Spoons

These Spoons add something to the launcher, and each works without it too. They are from [Spoons2](https://github.com/saemeon/Spoons2), by the author of the launcher. Load only those you want:

```js
hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" })
hs.spoons.use("KeyPanel", { source: "saemeon/Spoons2" })
hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" })
hs.spoons.use("WiiM", { source: "saemeon/Spoons2" })
hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" })
hs.spoons.use("MediaStack", { source: "saemeon/Spoons2" })
hs.spoons.use("KeyboardLock", { source: "saemeon/Spoons2" })
hs.spoons.use("Timers", { source: "saemeon/Spoons2", start: true })
hs.spoons.use("AutoQuit", { source: "saemeon/Spoons2", config: { apps: { "com.apple.Preview": 30 } }, start: true })
```

| Spoon | What it adds |
|---|---|
| [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) | A nicer list, with themes, a grid and a panel for the actions |
| [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) | Tiles for the media controls and for key sequences |
| ScreenEffects | Confetti and other effects on the screen |
| [WiiM](https://saemeon.github.io/CommandLayer.spoon2/spoon-WiiM.html) | Lists and controls WiiM speakers |
| VoiceInput | Listens, for the plugin [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html) |
| [MediaStack](https://saemeon.github.io/CommandLayer.spoon2/spoon-MediaStack.html) | Plex, qBittorrent, Radarr and Sonarr |
| KeyboardLock | Blocks the keyboard for some seconds, so that you can clean it |
| Timers | Countdown timers with names |
| AutoQuit | Quits the apps you name when you have not used them for some minutes |

Hammerspoon downloads a Spoon the first time it loads it. To get a newer version, run `hs.spoons.update("KeyPanel")` in Hammerspoon's console.

[TextCapture](https://github.com/hugoh/TextCapture.spoon2) is by hugoh. It copies the text in an area of the screen:

```js
hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" })
```

[More Spoons by many people](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons) are on the website, and [Find Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-findspoons.html) looks for them from the launcher. Some Spoons can do more than their actions. The plugin [Other Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html) has a setting to call that from the launcher too.
