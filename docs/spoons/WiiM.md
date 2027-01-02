<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# WiiM

Finds WiiM network speakers and streamers, reads what they play and steers them.

Version 0.3.0 · by Simon Niederberger · [The Mac](../plugins/README.md#the-mac) · [Source and documentation](https://github.com/saemeon/Spoons2#wiim)

## Before you start

- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your `init.js`, and reload Hammerspoon:

    ```js
    hs.spoons.use("WiiM", { source: "saemeon/Spoons2" })
    ```

- Allow [Local Network](../using.md#permissions) to find the speakers.

<!-- Written by hand from here on. -->

`wiim ` lists the speakers on your network with what they play. Pick one for its volume, source, presets, equaliser, repeat, output and sleep timer.

Each option is a command too, such as "WiiM: Play or Pause". With more than one speaker it asks which one. `wiim.defaultSpeaker` sets the one that is meant. A key can name a speaker:

```json
{ "key": "ctrl+alt+up", "global": true, "command": "wiim.volume.increase", "args": { "entry": "Kitchen" } }
```

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Equaliser | `wiim.equaliser` |
| Mute | `wiim.mute` |
| Next Track | `wiim.next` |
| Output | `wiim.output` |
| Play or Pause | `wiim.playPause` |
| Preset | `wiim.preset` |
| Previous Track | `wiim.previous` |
| Repeat and Shuffle | `wiim.repeat` |
| Restart Speaker | `wiim.restart` |
| Sleep Timer | `wiim.sleepTimer` |
| Source | `wiim.source` |
| Volume: Decrease | `wiim.volume.decrease` |
| Volume: Increase | `wiim.volume.increase` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| WiiM | `wiim ` | Your WiiM speakers and streamers, with what each one plays. | `wiim` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `wiim.defaultSpeaker` |  | The name of the speaker that the commands and keys mean. Without one they ask, if there is more than one speaker. |
| `wiim.speakers` |  | Speakers that are not found by themselves, such as in another network. |
| `wiim.volumeStep` | `5` | How far one step of the volume goes, of 100. |
