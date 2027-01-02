<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# URL Handler

Lets a link run a command, so that a Stream Deck, Karabiner or a shortcut can use the launcher. A web page can open such a link too, so only the commands that you list run.

[Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/urlhandler.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=URL%20Handler%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).

<!-- Written by hand from here on. -->

"Copy Link", on a command, copies an address that runs it, with its arguments when the row has some. A Stream Deck, Karabiner, a shortcut or a note can open it. "Create Apple Shortcut" makes a shortcut of Apple's Shortcuts with the same address; macOS signs it with your contact details, and Apple gets a copy. Both are there while the plugin URL Handler is [on](../using.md#plugins-that-are-off).

Links run only the commands in `urlhandler.commands`. For another command the launcher asks first, and adds it to that list when you say Yes. **Any web page can then open such an address with arguments of its own**, so allow no command that runs what its arguments say, such as `shell.run`.

With such a link, a command can run [on an event](../events.md#commands-on-an-event), for example when a display is connected.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Copy Link | Copies an address that runs the command. | `urlhandler.copyLink` |
| Create Apple Shortcut | Makes a shortcut of Apple's app with this address. | `urlhandler.createShortcut` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `urlhandler.commands` |  | The ids of the commands a hammerspoon2://commandlayer?command=&lt;id>&amp;args=&lt;JSON object> URL may run. Any web page can open such a URL and choose the args, so list no command that runs what its args say, such as shell.run. The plugin has to be on. |

## More like this

[AppleScript](applescript.md) · [Fortune](fortune.md) · [Hammerspoon](hammerspoon.md) · [Raycast](raycast.md) · [Shell Commands](shell.md) · [Shortcuts](shortcuts.md) · [Your Actions](actions.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `canHaveLink`.
- A `hammerspoon2://commandlayer?command=<id>&args=<JSON object>` URL runs a command listed in `urlhandler.commands`; `urlhandler.copyLink` with `{ row }` copies the URL of a command's row, and asks before it adds the command to that list; off as shipped.

<!-- Written by hand up to here. -->
