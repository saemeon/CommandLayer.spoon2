<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Media

Plays, pauses and skips in the app that is playing, and changes or mutes the volume. Show Controls puts these on one panel.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/media.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Media%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Mute | `media.mute` |
| Next Track | `media.nextTrack` |
| Play/Pause | `media.playPause` |
| Previous Track | `media.previousTrack` |
| Show Controls | `media.showControls` |
| Volume Down | `media.volumeDown` |
| Volume Up | `media.volumeUp` |

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `media.playPause`, `media.nextTrack`, `media.previousTrack`, `media.volumeUp`, `media.volumeDown`, `media.mute` (through `host.systemKeyStroke(key)`), `media.showControls`: the view `media.controls` in the key panel.

<!-- Written by hand up to here. -->
