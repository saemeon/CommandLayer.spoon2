<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# System

Locks, sleeps, restarts and shuts down the Mac, and logs out. Switches dark mode, hidden files and Stage Manager. Empties the trash, ejects disks, closes notifications and starts dictation. Opens an item with an app you choose.

[The Mac](../plugins/README.md#the-mac) · [Source](../../CommandLayer.spoon2/plugins/system.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=System%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to close notifications and to start dictation.
- Allow [Automation](../using.md#permissions) of Finder and System Events, for the trash, hidden files, dark mode, restart, shut down and log out.

<!-- Written by hand from here on. -->

These are commands: Lock Screen, Sleep, Sleep Displays, Start Screen Saver, Restart…, Shut Down…, Log Out…, Empty Trash…, Toggle Dark Mode, Toggle Hidden Files, Toggle Stage Manager and Start Dictation. The four with dots ask first.

Toggle Hidden Files shows or hides the files in Finder whose names start with a dot. Finder has to start again for it, so its windows close. While Finder is busy, such as with a copy, it does not quit and nothing changes.

"Dismiss Notifications" closes the notifications on screen. Of a stack it clears all, and if Notification Centre is open, those in it too. It presses only their Close or Clear All, never another button such as Reply. It needs the permission to control other apps.

"Eject…" lists the disks, sticks, disk images and network shares, and ejects the one you pick. When a disk cannot go, the alert says what macOS answers.

Start Dictation picks the item of that name in the Edit menu of the app in front. An app without it cannot take dictation this way.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Dismiss Notifications |  | `system.dismissNotifications` |
| Eject… |  | `system.eject` |
| Emoji &amp; Symbols |  | `system.emojiAndSymbols` |
| Empty Trash… |  | `system.emptyTrash` |
| Lock Screen |  | `system.lockScreen` |
| Log Out… |  | `system.logOut` |
| Open With… | Opens the item with an app that you pick. | `system.openWith` |
| Restart… |  | `system.restart` |
| Shut Down… |  | `system.shutDown` |
| Sleep |  | `system.sleep` |
| Sleep Displays |  | `system.sleepDisplays` |
| Start Dictation |  | `system.startDictation` |
| Start Screen Saver |  | `system.startScreenSaver` |
| Toggle Dark Mode |  | `system.toggleDarkMode` |
| Toggle Hidden Files |  | `system.toggleHiddenFiles` |
| Toggle Stage Manager |  | `system.toggleStageManager` |

## More like this

[Audio Devices](audio.md) · [Bluetooth](bluetooth.md) · [Keep Awake](keepawake.md) · [Keyboard Layouts](layouts.md) · [Media](media.md) · [My IP](myip.md) · [Screenshots](screenshots.md) · [System Settings](systemsettings.md) · [Tailscale](tailscale.md) · [VPN](vpn.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `disk` (with `path`).
- Context keys: `isDark`, `showsHiddenFiles`, `stageManager`.
- `system.eject` with `{ disk }`, the source `system.disks`; `system.open` and `system.reveal` with `{ target, bundle, application, title }` (a path or URL; an alert when it fails, so prefer them to `cl.host.open`), `system.openWith` with `{ target, app: { path, name } }`, `system.copy` with `{ text, isPrivate }`, where `isPrivate` keeps it out of clipboard histories, `system.paste` with `{ text }`, for files `{ paths }`, or `{ copied: true }` for what is on the clipboard already, `system.sleepDisplays`, `system.toggleHiddenFiles`, `system.toggleStageManager`, `system.dismissNotifications`.

<!-- Written by hand up to here. -->
