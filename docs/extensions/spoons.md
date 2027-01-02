# Plugins and Spoons

A plugin is built in, and you switch it on or off. A Spoon is a program of its own, which you load in your `init.js`. [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) has them all.

## Plugins that are off

A few plugins that not many people need are switched off at first: IMDb, QR Code, Fortune, Do What I Say, Open and Save Dialogs, Todoist, Notion, Linear, Slack, VS Code Bridge and URL Handler. Switch one on in the start page ("Welcome") or in the settings window, under Plugins.

## Plugins and the apps they use

A plugin is switched on or off in the settings window, or in `settings.json` with its name:

```json
"slack.enabled": true,
"editor.application": "cursor",
"terminal.application": "wezterm",
"browser.application": "org.mozilla.firefox",
"browser.searchUrl": "https://www.google.com/search?q=%s"
```

- `editor.application`: the editor that opens files and folders: `code`, `cursor`, `zed` or `subl`. `auto` (default) takes the first one installed.
- `terminal.application`: the terminal that runs commands: `terminal` (default), `wezterm`, `kitty` or `alacritty`.
- `browser.application`: the bundle id of the browser that opens addresses. Empty, it is your default browser.
- `browser.searchUrl`: where "Search the Web" goes. `%s` is your text.

The names of the plugins are on the page [Extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html).

## Other Spoons

The launcher uses other Spoons that you load in your `init.js`. These are from [Spoons2](https://github.com/saemeon/Spoons2), my collection. Each works without the launcher too. Load only those you want:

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

RichChooser draws [the list](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). KeyPanel draws the [tiles](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) of the media controls and of key sequences. ScreenEffects plays confetti and other effects. WiiM lists and steers [WiiM speakers](https://saemeon.github.io/CommandLayer.spoon2/spoon-WiiM.html). VoiceInput listens for [Voice](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html). MediaStack brings [Plex, qBittorrent, Radarr and Sonarr](https://saemeon.github.io/CommandLayer.spoon2/spoon-MediaStack.html). KeyboardLock, Timers and AutoQuit are small helpers; AutoQuit quits only the apps you name there, each after its minutes. All of them have [a page](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons). Hammerspoon downloads a Spoon the first time; `hs.spoons.update("KeyPanel")` in its console gets a newer version.

[TextCapture](https://github.com/hugoh/TextCapture.spoon2) is by hugoh. It copies the text in an area of the screen:

```js
hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" })
```

[The Spoons that add something to the launcher](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons), by many people, are on the website. To look for more from the launcher, open [Find Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-findspoons.html). What a Spoon can do beside its own actions is a setting of [Other Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html).
