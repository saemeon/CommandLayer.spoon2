<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Bluetooth

Lists the Bluetooth devices that are paired with this Mac, such as headphones. Pick one to connect it, or to disconnect it when it is connected. Pair new devices in System Settings.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/bluetooth.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Bluetooth%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Connect or Disconnect… | `bluetooth.toggle` |
| Connect… | `bluetooth.connect` |
| Disconnect… | `bluetooth.disconnect` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Bluetooth |  | The Bluetooth devices that are paired with this Mac, connected ones first. | `bluetooth` |

## More like this

[Audio Devices](audio.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `bluetoothDevice` (with `connected`).
- `bluetooth.toggle`, `bluetooth.connect`, `bluetooth.disconnect` with `{ device }` (an item or its address).

<!-- Written by hand up to here. -->
