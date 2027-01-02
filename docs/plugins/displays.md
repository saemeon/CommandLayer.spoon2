<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/displays.js. -->

# Displays

Changes the resolution and brightness of a display, and which one is the main display. A new resolution goes back after 15 seconds unless you keep it. The brightness of most external displays needs BetterDisplay.

Version 0.1.0 · changed 2027-01-02

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/displays.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Displays%3A%20)

**Displays** lists the connected displays. Pick one to change its resolution or brightness, or to make it the main display. A new resolution goes back after 15 seconds unless you pick "Keep". macOS cannot change the brightness of most external displays; with [BetterDisplay](https://betterdisplay.pro) and its command line tool the launcher can.

## Commands

| Command | Id |
| --- | --- |
| Brightness: Decrease | `displays.brightness.decrease` |
| Brightness: Increase | `displays.brightness.increase` |
| Make Main Display | `displays.makeMain` |
| Resolution | `displays.resolution` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Displays |  | The connected displays: resolution, brightness and the main display. | `displays` |

## More like this

[App Menus](appmenus.md) · [Applications](apps.md) · [Desktops](spaces.md) · [Windows](windows.md) · [yabai](yabai.md)

## For keys and plugins of your own

- Context keys: `onlyDisplay`.
- `displays.resolution`, `displays.brightness.increase`, `displays.brightness.decrease`, `displays.makeMain` with `{ entry }` (a display's id).
