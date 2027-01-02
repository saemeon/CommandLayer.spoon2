<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/filedialog.js. -->

# Open and Save Dialogs

Experimental. With an Open or Save dialog in front, pick a folder in the launcher, and the dialog goes there. Needs the permission to control other apps.

Version 0.1.0 · changed 2027-01-02

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/filedialog.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Open%20and%20Save%20Dialogs%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).
- Allow [Control of Other Apps](../using.md#permissions) to lead the dialog to a folder.

## How to use it

Experimental, and off at first: switch on the plugin Open and Save Dialogs, or set `"filedialog.enabled": true`.

With such a dialog in front, open the launcher, find a folder, press `cmd+k` and pick "Go to Folder in Dialog…". The launcher opens macOS's own field for a folder (`shift+cmd+G`), types the path and presses return. It presses return only when that field holds your folder. Otherwise it stops and says so, and nothing is opened or saved. An app with a dialog of its own, not that of macOS, does not work.

## Commands

| Command | Id |
| --- | --- |
| Go to Folder in Dialog… | `filedialog.goTo` |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

## For keys and plugins of your own

- Context keys: `hasFileDialog`.
- `filedialog.goTo` with `{ folder }` (an item or a path); off as shipped and not proved on screen.
