<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Keep Awake

Keeps the Mac awake, for a number of minutes or until you allow sleep again. Shows which other programs keep it awake.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/keepawake.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Keep%20Awake%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Allow Sleep | `keepawake.off` |
| Keep Awake | `keepawake.toggle` |
| Keep Awake | `keepawake.on` |
| Keep Awake For… | `keepawake.for` |
| Minutes: Decrease | `keepawake.minutes.decrease` |
| Minutes: Increase | `keepawake.minutes.increase` |
| What Is Keeping It Awake | `keepawake.holders` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Keep Awake |  | Whether the Mac is kept awake, for how long and by what, and the switch for it. | `keepawake` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `keepawake.display` | `true` | Keep the display awake too, not only the machine. |
| `keepawake.durations` | `[15,60,120]` | The minutes Keep Awake For… offers. |

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `keepAwake`.
- `keepawake.for` with `{ value }`.

<!-- Written by hand up to here. -->
