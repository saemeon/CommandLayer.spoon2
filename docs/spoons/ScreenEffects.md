<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# ScreenEffects

37 effects over the screen: confetti, weather, animals, a disco, broken glass, beer, a banner with your text.

Version 0.22.0 · by Simon Niederberger · [The Mac](../plugins/README.md#the-mac) · [Source and documentation](https://github.com/saemeon/Spoons2#screeneffects)

## Before you start

- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your `init.js`, and reload Hammerspoon:

    ```js
    hs.spoons.use("ScreenEffects", { source: "saemeon/Spoons2" })
    ```

<!-- Written by hand from here on. -->

An effect can end a command of your own, here on a key:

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

<!-- Written by hand up to here. -->

## Actions

They are in the first list, as `ScreenEffects: Confetti`. The others: Fireworks, Snow, Rain, Thunderstorm, Emoji Rain, Flock of Birds, Galloping Horses, Horse Race, Greyhound Race, Beaver, People Walking By, Runners, Disco, Concert, Tap the Beat, Dance to the Music, Concert to the Music, Dancers, Protest, Dog Chases Cat, Gift, Zoo, Rocket, Balloons, Hearts, Slice the Fruit, Blizzard, Cat Chases Mouse, Animals on Windows, Insects, Spider Web, Broken Glass, Termites, Beer, Lawn Mower, Flying Toasters, Lasers, Spotlight, Surprise Me, Banner….

## Commands

| Command | Id |
| --- | --- |
| Banner | `screeneffects.banner` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `screeneffects.banners` | a list | The texts that Banner offers, beside the one you type. |
