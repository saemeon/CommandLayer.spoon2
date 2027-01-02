<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/yabai.js. -->

# yabai

Lists the spaces of the window manager yabai and goes to the one you pick. yabai gives the list and does the switch.

Version 0.1.0 · changed 2027-01-02

[Apps and Windows](../plugins/README.md#apps-and-windows) · [Source](../../CommandLayer.spoon2/plugins/yabai.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=yabai%3A%20)

## Before you start

- It needs yabai: see github.com/asmvik/yabai.

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Focus Space | Goes to the space. | `yabai.focusSpace` |

## More like this

[App Menus](appmenus.md) · [Applications](apps.md) · [Desktops](spaces.md) · [Displays](displays.md) · [Windows](windows.md)

## For keys and plugins of your own

- Kinds of rows: `yabaiSpace`.
- `yabai.focusSpace` with `{ space }` (an item, a number or a label); no rows without its socket.
