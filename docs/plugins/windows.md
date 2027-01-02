<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Windows

Goes to an open window. Moves and resizes the window in front: halves, thirds, fourths, sixths, full screen, next screen or your own layouts, and puts it back. Saves where all windows are, and restores it. Needs the permission to control other apps.

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/windows.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Windows%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to move windows and go to one.

<!-- Written by hand from here on. -->

**Open Windows** lists the open windows, and a pick goes to one. "Window: Left Half" and its like move the window in front: halves, thirds, fourths (columns), sixths, corners, full height or width, full screen and the next screen. "Window: Move to Layout…" also has layouts of your own, each with its left edge, top edge, width and height as shares of the screen:

```json
"windows.layouts": [
    { "title": "Reading", "unit": [0.2, 0, 0.6, 1] },
    { "title": "Recording", "x": 100, "y": 50, "width": 1280, "height": 720 },
    { "title": "Side Column", "unit": [1, 0, 0, 1], "width": 420 }
]
```

- `x`, `y`, `width` and `height` are in points. `x` and `y` are counted from the top left corner of the screen, without the menu bar and the Dock.
- Each goes before its part of `unit`. Side Column is 420 points wide at the right edge: a window with a width or height in points moves back onto the screen when it does not fit.
- What is left out stays as the window has it: `{ "title": "Laptop Size", "width": 1280, "height": 800 }` changes the size only.

"Window: Restore" puts a window back where it was before the launcher last moved it. A second Restore undoes the first. The launcher remembers this until Hammerspoon 2 quits or reloads. It knows nothing of a move that you made with the mouse or another tool. When the display is no longer connected, the window stays and the launcher says so.

## All windows at once

"Window: Save Arrangement…" asks for a name and saves where the windows on your screens are now. The arrangement is then in the first list under its name, and a pick puts the windows back. "Delete Arrangement…" is among its actions (`cmd+k`). A key can name one:

```json
{ "key": "ctrl+alt+1", "global": true, "command": "windows.restoreArrangement", "args": { "arrangement": "Desk" } }
```

- Saved are the windows you can see on the desktops in front. Minimised windows, those on other desktops and those in full screen are not.
- An app that is not open stays closed, and no window is opened. The launcher names the app, and puts the other windows back.
- A window of a display that is not connected stays where it is, and the launcher names the display. On a display with another resolution, place and size are scaled.
- Of several windows of one app, each gets its own place while it stays open. After that, the title decides, and then the order, front to back. Windows that are left over stay where they are.
- A window that is minimised now comes out of the Dock. A window on another desktop gets its place there, as Hammerspoon 2 cannot move it to this one. Which window lies on top does not change.

The arrangements are in `arrangements.json` in your folder, with the titles of the windows.

## Another tool moves the windows

`windows.provider` lets Rectangle, yabai, AeroSpace or Raycast move the windows. If the tool does not have a move, the launcher says so. None of them has your own layouts or puts an arrangement back. Restore is then the one of Rectangle or Raycast; yabai and AeroSpace have none.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Bottom Half |  | `windows.bottomHalf` |
| Bottom Left |  | `windows.bottomLeft` |
| Bottom Left Sixth |  | `windows.bottomLeftSixth` |
| Bottom Middle Sixth |  | `windows.bottomMiddleSixth` |
| Bottom Right |  | `windows.bottomRight` |
| Bottom Right Sixth |  | `windows.bottomRightSixth` |
| Center |  | `windows.center` |
| Close |  | `windows.close` |
| Delete Arrangement… |  | `windows.deleteArrangement` |
| First Fourth |  | `windows.firstFourth` |
| Focus |  | `windows.focus` |
| Last Fourth |  | `windows.lastFourth` |
| Left Half |  | `windows.leftHalf` |
| Left Third |  | `windows.leftThird` |
| Left Two Thirds |  | `windows.leftTwoThirds` |
| Maximize |  | `windows.maximize` |
| Maximize Height |  | `windows.maximizeHeight` |
| Maximize Width |  | `windows.maximizeWidth` |
| Middle Third |  | `windows.middleThird` |
| Minimize |  | `windows.minimize` |
| Move to Layout… |  | `windows.move` |
| Move to Next Screen |  | `windows.moveToNextScreen` |
| Restore |  | `windows.restore` |
| Restore Arrangement… | Puts all windows back. | `windows.restoreArrangement` |
| Right Half |  | `windows.rightHalf` |
| Right Third |  | `windows.rightThird` |
| Save Arrangement… | Saves where all windows are, under a name. | `windows.saveArrangement` |
| Second Fourth |  | `windows.secondFourth` |
| Show Controls |  | `windows.showControls` |
| Third Fourth |  | `windows.thirdFourth` |
| Toggle Full Screen |  | `windows.toggleFullScreen` |
| Top Half |  | `windows.topHalf` |
| Top Left |  | `windows.topLeft` |
| Top Left Sixth |  | `windows.topLeftSixth` |
| Top Middle Sixth |  | `windows.topMiddleSixth` |
| Top Right |  | `windows.topRight` |
| Top Right Sixth |  | `windows.topRightSixth` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Open Windows |  | The open windows of all apps. Return goes to the window. | `windows` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `windows.animationDuration` | `0` | Seconds a window takes to move with Hammerspoon; 0 moves it at once. |
| `windows.layouts` |  | Your own layouts for Move to Layout…. Each has a unit, or values in points, or both: a value in points goes before its part of the unit. What is left out stays as the window has it. |
| `windows.limit` | `50` | At most this many windows are listed. |
| `windows.provider` | `"hammerspoon"` | What moves windows: the layouts, the next screen and full screen. A move the tool does not have says so. |
| `windows.source` | `"recent"` | Which windows are listed. |

## More like this

[App Menus](appmenus.md) · [Applications](apps.md) · [Desktops](spaces.md) · [Displays](displays.md) · [yabai](yabai.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `window`, `windowArrangement`.
- Context keys: `focusedWindow`.
- `windows.move` with `{ layout }`; `windows.restore`; `windows.saveArrangement` with `{ name }`, `windows.restoreArrangement` and `windows.deleteArrangement` with `{ arrangement }` (an item or its name), kept in `arrangements.json` of the person's folder; `windows.showControls`: the view `windows.controls`; the setting `windows.provider` sends the moves to Rectangle, yabai, AeroSpace or Raycast.

<!-- Written by hand up to here. -->
