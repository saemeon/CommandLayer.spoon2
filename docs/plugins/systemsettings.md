<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/systemsettings.js. -->

# System Settings

Opens a page of macOS System Settings, or copies its link.

Version 0.1.1 · changed 2027-01-02

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/systemsettings.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=System%20Settings%3A%20)

## Commands

| Command | Id |
| --- | --- |
| Copy URL | `systemsettings.copyUrl` |
| Open Pane | `systemsettings.openPane` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| System Settings |  | The pages of macOS System Settings. | `systemsettings` |

## Changelog

- 0.1.1 (2027-01-02): The pages for the battery and for headphones have names that people know.

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System](system.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

## For keys and plugins of your own

- Kinds of rows: `systemSettingsPane` (with `url`).
- `systemsettings.openPane`, `systemsettings.copyUrl` with `{ pane }`.
