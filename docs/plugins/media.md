<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/media.js. -->

# Media

Plays, pauses and skips in the app that is playing, and changes or mutes the volume. Show Controls puts these on one panel.

Version 0.1.0 · changed 2027-01-02

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/media.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Media%3A%20)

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

## For keys and plugins of your own

- `media.playPause`, `media.nextTrack`, `media.previousTrack`, `media.volumeUp`, `media.volumeDown`, `media.mute` (through `host.systemKeyStroke(key)`), `media.showControls`: the view `media.controls` in the key panel.
