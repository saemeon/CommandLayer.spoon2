<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# App Menus

Finds a menu item of the app in front by its name and picks it, or copies its path. Opens a recent document of an app that has such a menu. Needs the permission to control other apps.

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/appmenus.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=App%20Menus%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read and pick the menu items.

<!-- Written by hand from here on. -->

The menu items of an app are in the first list while that app is in front. To have one there always, press `cmd+k` on it and pick "Add to Favorites". It then works from any app, and starts its own app if that is not running. "Set Keybinding…" gives it a key.

For several items of an app, name the app in `settings.json`. The launcher then lists its File menu down to the first separator. It leaves out items that cannot be chosen from another app. `sections` takes more of the menu, `menus` names other menus, and `items` names single items of the File menu, or of the menus in `menus`. Items in a submenu are not found:

```json
"appmenus.apps": [
    { "app": "com.apple.finder" },
    { "app": "com.apple.TextEdit", "sections": 2 },
    { "app": "com.brave.Browser", "items": ["New Private Window with Tor", "Reopen Closed Tab"] }
]
```

The app has to run once after each reload before its items are there. A pick starts it again if it was closed.

## Recent documents of an app

"Open Recent…" lists the documents that an app opened last. It is under `cmd+k` on an app that runs, also when it is not in front. On its own it takes the app in front.

The list is the one of the app's own File menu, "Open Recent". It is not there for:
- an app that does not run. macOS keeps such a list for many apps, but it lets no other app read it without Full Disk Access. Spotlight knows when a file was opened, but not with which app.
- an app without that submenu in its File menu, such as Finder, which has Recent Folders under Go.
- an app in a language other than English, German, French, Spanish, Italian, Portuguese or Dutch, as the submenu is found by its name.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Copy Menu Path |  | `appmenus.copyMenuPath` |
| Open Recent… | Lists the documents that an app opened last. | `appmenus.openRecent` |
| Select Menu Item |  | `appmenus.select` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| App Menus |  | The menu items of the app in front, to find and pick one without the mouse. | `menus` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `appmenus.apps` |  | Apps whose menu items are always in the first list, not only while the app is in front. |
| `appmenus.cacheSeconds` | `30` | How long an app's menus are kept before they are read again. |
| `appmenus.maxDepth` | `3` | How deep submenus are followed. |
| `appmenus.maxItems` | `400` | At most this many menu items from one app. |
| `appmenus.skipMenus` | `["Apple","Services"]` | Menus that are not listed, by title. |

## More like this

[Applications](apps.md) · [Desktops](spaces.md) · [Displays](displays.md) · [Windows](windows.md) · [yabai](yabai.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `menu`.
- `appmenus.select` with `{ app, path }`, `appmenus.openRecent` with `{ app }` (an item or a bundle id).

<!-- Written by hand up to here. -->
