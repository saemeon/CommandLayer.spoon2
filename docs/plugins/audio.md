<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Audio Devices

Chooses the device that plays sound and the one that records it. Sets the volume to a number. Mutes and unmutes all microphones.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/audio.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Audio%20Devices%3A%20)

<!-- Written by hand from here on. -->

"Set Volume to…" asks for a number from 0 to 100. macOS cannot change the volume of some devices, such as many external displays. A key can name the number: `{ "key": "ctrl+alt+0", "global": true, "command": "audio.setVolume", "args": { "percent": 30 } }`.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Set Input Device… | `audio.setInputDevice` |
| Set Output Device… | `audio.setOutputDevice` |
| Set Volume to… | `audio.setVolume` |
| Toggle Microphone Mute | `audio.toggleMicrophoneMute` |

## More like this

[Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `audio.setOutputDevice`, `audio.setInputDevice` with `{ device }` (a UID), `audio.setVolume` with `{ percent }` (0 to 100), `audio.toggleMicrophoneMute` with `{ muted }`.

<!-- Written by hand up to here. -->
