# Events and scripts

You can run a command of the launcher from Apple's Shortcuts, a script or another Spoon, or when something happens on your Mac. For a terminal or a coding agent, see [Command line](command-line.md).

## Before you start

Each command has an id, such as `system.lockScreen`. Whatever runs a command from outside names this id, as a key does.

- **Give every argument.** For a missing one the command takes what is in front, such as the window, or the launcher opens and asks. A command that asks if you are sure does so here too.
- What a command [requires](../configure/entries.md#what-a-command-requires) is checked as always, and made true if it can be.
- The launcher ignores the `when` of the command here. Put your own condition around the call.
- The page Keybindings of the settings window shows the id of each command.

## The address of a command

Each command can have an address. Whatever opens it runs the command: an Apple Shortcut, a script, or an app for keys and buttons. This one puts back the windows that you saved as the arrangement `Desk`:

```text
hammerspoon2://commandlayer?command=windows.restoreArrangement&args=%7B%22arrangement%22%3A%22Desk%22%7D
```

The arguments are `{"arrangement":"Desk"}`, encoded as an address needs it.

> [!WARNING]
> Any web page can open such an address too, with arguments of its own. So never allow a command that runs what its arguments say, such as `shell.run`. Allow others only if they do no harm with any argument.

Only the commands in the list `urlhandler.commands` run. To allow one:

1. Switch on the plugin URL Handler, which is [off by default](../extensions/spoons.md#switch-a-plugin-on-or-off).
2. Press `cmd+k` on a command and pick `Copy Link`. If the command is not allowed yet, the launcher asks, and adds it to the list `urlhandler.commands`. For a command that runs what its arguments say there is no link: make a [task](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) of it, and copy the link of the task.

## Commands on an event

A command can run by itself: when a display is connected, when an app opens, or every day at nine. The launcher watches nothing itself. Something else notices the event and runs the command.

| What notices it | Good for |
| --- | --- |
| [Apple's **Shortcuts**](#with-shortcuts) | Nothing to write. The only one for Focus, an email or message, an alarm and a place |
| [**MacWatcher**](#with-macwatcher), a Spoon by hugoh | Sleep and wake, lock and unlock, Wi-Fi, light and dark mode |
| [Your **`init.js`**](#in-initjs) | Everything that Hammerspoon notices, with a condition of your own |

Which events there are:

| Event | Shortcuts | Hammerspoon, in `init.js` |
| --- | --- | --- |
| A time of day | yes | `hs.timer.doAt` |
| A display is connected | yes | `hs.screen` |
| An app opens or closes | the apps you name | `hs.application`, any app |
| Wi-Fi, Bluetooth, power | yes | `hs.wifi`, `hs.bluetooth`, `hs.power` |
| A drive, a folder | yes | `hs.fs` |
| Sleep and wake, lock and unlock | no | `hs.power` |
| Light and dark mode | no | `hs.hostinfo` |
| USB, the camera | no | `hs.usb`, `hs.camera` |
| A Focus, an email or message, an alarm, a place | yes | no |

### With Shortcuts

1. Switch on the plugin URL Handler, which is [off by default](../extensions/spoons.md#switch-a-plugin-on-or-off).
2. Press `cmd+k` on a command and pick `Create Apple Shortcut`. The launcher asks if [the address of the command](#the-address-of-a-command) may run it. Then it opens the Shortcuts app with a shortcut that runs it.
3. Click Add.
4. Open the shortcut and add an automation, such as a display that is connected.

macOS signs such a shortcut with your contact details before Shortcuts accepts it, and Apple gets a copy. Apple describes it under ["Run shortcuts from the command line"](https://support.apple.com/guide/shortcuts-mac/run-shortcuts-from-the-command-line-apd455c82f02/mac). If you do not want that, make a shortcut yourself with the action Open URLs and the address of the command.

Use one shortcut for each event: a shortcut cannot always tell which of its automations started it.

### With MacWatcher

[MacWatcher](https://github.com/hugoh/MacWatcher.spoon2) calls a function of yours. This opens your reminders five seconds after the Mac wakes or is unlocked:

```js
hs.spoons.use("MacWatcher", {
    source: "https://github.com/hugoh/MacWatcher.spoon2/releases/latest/download/MacWatcher.spoon2.zip",
    fn: (watcher) => watcher.whenResume(() => hs.spoons.CommandLayer.executeCommand("quickOpen", { picker: "reminders" }), 5),
    start: true,
})
```

### In init.js

This puts the windows back when a display is added, and opens your calendar every day at nine. Save the arrangement first, with `Window: Save Arrangement…` and the name `Desk`:

```js
const run = (id, args) => hs.spoons.CommandLayer.executeCommand(id, args)

let displays = hs.screen.all().length
hs.screen.on("change", () => {
    const now = hs.screen.all().length
    if (now > displays) run("windows.restoreArrangement", { arrangement: "Desk" })
    displays = now
})

hs.timer.doAt(9 * 60 * 60, 24 * 60 * 60, () => run("quickOpen", { picker: "calendar" }))
```

The events are in [Hammerspoon's documentation](https://www.hammerspoon.org/2/main/js/): look for `on` in `hs.screen`, `hs.application`, `hs.wifi`, `hs.power`, `hs.usb` and others.

## A button on the desktop

A widget of Apple's Shortcuts can run a command with a click.

1. [Make a shortcut for the command](#with-shortcuts).
2. [Add the widget of Shortcuts](https://support.apple.com/guide/shortcuts-mac/run-shortcuts-from-a-widget-apd029b36d05/mac) to your desktop or to Notification Center.
3. Choose the shortcut in the widget.

A large widget shows a folder of shortcuts.
