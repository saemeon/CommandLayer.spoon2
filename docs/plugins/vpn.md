<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# VPN

Connects and disconnects the VPNs of this Mac, those of apps too. IKEv2 connections made in System Settings are missing, as macOS does not let other programs control them.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/vpn.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=VPN%3A%20)

<!-- Written by hand from here on. -->

**VPN Connections** lists the VPN connections of this Mac, with the connected ones first. Pick one to connect it, or to disconnect it when it is connected. The launcher then waits and tells you what came of it.

| Connection | In the list |
| --- | --- |
| L2TP and Cisco IPSec, made in System Settings | yes |
| Of an app, such as Proton VPN | yes, but the app decides whether another program can connect it |
| IKEv2, made in System Settings | no: macOS's tool `scutil` does not know it. Use System Settings > VPN |
| Tailscale | no: it has [a plugin of its own](tailscale.md). It is here only when that plugin is off or the command `tailscale` is missing |

If a connection of an app does not connect, connect it in the app: `cmd+k` has Open Its App. Proton VPN describes no way for other programs to connect it. An app can also connect again by itself after you disconnect. Turn that off in the app.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Connect or Disconnect… | `vpn.toggle` |
| Connect… | `vpn.connect` |
| Disconnect… | `vpn.disconnect` |
| Open Its App | `vpn.openApp` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| VPN Connections |  | The VPN connections that macOS lets other programs control, connected ones first. | `vpn` |

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `vpnConnection` (with `connected`, `application`).
- `vpn.toggle`, `vpn.connect`, `vpn.disconnect` with `{ connection }` (an item or its id in `scutil --nc list`), `vpn.openApp` with an item.

<!-- Written by hand up to here. -->
