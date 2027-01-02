<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Screenshots

Takes screenshots with macOS's own tools, lists those you have with their pictures, and pastes the latest one.

[The Mac](../plugins/README.md#the-mac), [Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/screenshots.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Screenshots%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to press macOS's own shortcuts and to paste.

<!-- Written by hand from here on. -->

**Screenshots** lists your screenshots, the latest first, with the actions of a file under `cmd+k`. With RichChooser 0.24 or newer it is a grid of pictures. "Paste Latest Screenshot" pastes the newest one into the app in front, as a file that you copied in Finder. It then stays on the clipboard.
- The folder is the one that macOS saves screenshots in: press `shift+cmd+5`, then Options. Only screenshots that are still in that folder count.
- While the small preview is in the corner of the screen, macOS has not saved the file yet, and the screenshot before it is pasted. To avoid the wait, switch "Show Floating Thumbnail" off in the same Options.
- An app that takes no files pastes the name of the file, or nothing.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Capture Entire Screen |  | `screenshots.captureScreen` |
| Capture Selected Portion |  | `screenshots.captureSelection` |
| Copy Entire Screen |  | `screenshots.copyScreen` |
| Copy Selected Portion |  | `screenshots.copySelection` |
| Paste Latest Screenshot | Pastes the newest screenshot as a file. | `screenshots.pasteLatest` |
| Show Toolbar | Opens macOS's own tools for screenshots and recordings. | `screenshots.showToolbar` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Screenshots |  | The screenshots in the folder where macOS saves them, the latest first. | `screenshots` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `screenshots.limit` | `25` | How many screenshots are listed. |

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [System](system.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `file`.
- `screenshots.pasteLatest`, `screenshots.showToolbar`, `screenshots.captureScreen`, `screenshots.captureSelection`, `screenshots.copyScreen`, `screenshots.copySelection`.

<!-- Written by hand up to here. -->
