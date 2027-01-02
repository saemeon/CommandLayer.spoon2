<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# My IP

Copies the IP address of this Mac: the one in your own network, or the public one. For the public one it asks the website ipify, and only when you pick that command.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/myip.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=My%20IP%3A%20)

<!-- Written by hand from here on. -->

"Copy Local IP Address" copies the address of this Mac in your own network. "Copy Public IP Address" copies the one that websites see. For that it asks [ipify](https://www.ipify.org), and only when you pick it. `myip.service` names another website.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy Local IP Address | `myip.copyLocal` |
| Copy Public IP Address | `myip.copyPublic` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `myip.service` | `"https://api.ipify.org"` | The address that is asked for the public IP address. It has to answer with the IP address and nothing else. |

## What leaves this Mac

Nothing, but for the public address: then the website in `myip.service` is asked, and it sees that address.

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [Screenshots](screenshots.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `myip.copyLocal`, `myip.copyPublic`, which asks `myip.service`.

<!-- Written by hand up to here. -->
