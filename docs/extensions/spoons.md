# Add extensions

Extensions add commands, lists and settings to the launcher. There are two kinds:

- A **plugin** runs inside the launcher. Most come with it, and you switch each one on or off. You can also add your own.
- A **Spoon** is a package for Hammerspoon, which also works without the launcher. You load it in your `init.js`.

[All extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) says what each one does and what it needs. You can also [write one](../write/plugin.md).

## Switch a plugin on or off

Most plugins are on by default. Use the section Extensions of the settings window, or write the name of the plugin into `settings.json`, which `Open Settings (JSON)` opens:

```json
"slack.enabled": true
```

To find the plugins that are off, search [all extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html) for `off by default`, which each of them says. The start page, `Welcome`, can switch them on too.

## Load a Spoon

These go well with the launcher:

| Spoon | What it adds |
|---|---|
| [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html) | A list with themes, a grid, and a small panel for the commands on a row |
| [VoiceInput](https://saemeon.github.io/CommandLayer.spoon2/plugin-voice.html) | Commands and texts that you say |
| [ScreenEffects](https://saemeon.github.io/CommandLayer.spoon2/spoon-ScreenEffects.html) | Confetti and other effects on the screen |
| [KeyPanel](https://saemeon.github.io/CommandLayer.spoon2/plugin-keypanel.html) | Tiles for the media controls and for key sequences |

Write a line for each one that you want into `init.js`, and run `Hammerspoon: Reload`:

```js
hs.spoons.use("RichChooser", { source: "saemeon/Spoons2" })
hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" })
hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" })
hs.spoons.use("KeyPanel", { source: "saemeon/Spoons2" })
```

Hammerspoon downloads a Spoon the first time. To get a newer version, run `hs.spoons.update("KeyPanel")` in Hammerspoon's console.

[The other Spoons](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons) have their own line for `init.js` on their page. [Find Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-findspoons.html) looks for them from the launcher. Most are by other people, and nobody here has reviewed them. A Spoon can do all that Hammerspoon can, so read its code first.

The launcher shows what a Spoon offers for keys as commands. The plugin [Other Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html) can add more of what it does.

## Your editor, terminal and browser

Extensions that open a file, run a command line or open an address use these apps:

```json
"editor.application": "cursor",
"terminal.application": "wezterm",
"browser.application": "org.mozilla.firefox",
"browser.searchUrl": "https://www.google.com/search?q=%s"
```

- `editor.application`: the editor that opens files and folders: `code`, `cursor`, `zed` or `subl`. `auto` (default) takes the first one installed.
- `terminal.application`: the terminal that runs commands: `terminal` (default), `wezterm`, `kitty` or `alacritty`.
- `browser.application`: the bundle id of the browser that opens addresses. If it is empty, the launcher uses your default browser.
- `browser.searchUrl`: where `Search the Web` goes. `%s` is your text. The default is `https://duckduckgo.com/?q=%s`.
