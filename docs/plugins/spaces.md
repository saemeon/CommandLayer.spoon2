<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Desktops

Lists the desktops and fullscreen apps of each screen, which macOS calls Spaces, and goes to the one you pick. Adds and removes desktops. Mission Control opens for a moment, as macOS has no other way.

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/spaces.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Desktops%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to go to a desktop through Mission Control.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Add Desktop |  | `spaces.add` |
| App Exposé | Shows all windows of the app in front. | `spaces.appExpose` |
| Go to Desktop… |  | `spaces.goTo` |
| Mission Control |  | `spaces.missionControl` |
| Next Desktop |  | `spaces.next` |
| Previous Desktop |  | `spaces.previous` |
| Remove Desktop… |  | `spaces.remove` |
| Show Desktop |  | `spaces.showDesktop` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Desktops |  | The desktops and fullscreen apps of every screen, to go to one. | `spaces` |

## More like this

[App Menus](appmenus.md) · [Applications](apps.md) · [Displays](displays.md) · [Windows](windows.md) · [yabai](yabai.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `desktop`, `fullscreenSpace`.
- `spaces.goTo` with `{ space }` (an item or a desktop's number), `spaces.next`, `spaces.previous`, `spaces.add`, `spaces.remove`, `spaces.missionControl`, `spaces.appExpose`, `spaces.showDesktop`.

<!-- Written by hand up to here. -->
