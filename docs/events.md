# Commands on an event

A command can run by itself: when a display is connected, when an app opens, or every day at nine. The launcher watches nothing itself. Something else notices the event and runs the command by its id, as a key does.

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

## With Shortcuts

Give a shortcut an automation, and let it open the address of the command with the action Open URLs. "Copy Link" under `cmd+k` on a command copies that address. It needs the plugin URL Handler, which is [off at first](using.md#plugins-that-are-off). This one puts back the arrangement `Desk`. Its arguments are `{"arrangement":"Desk"}`, encoded as an address needs it:

```text
hammerspoon2://commandlayer?command=windows.restoreArrangement&args=%7B%22arrangement%22%3A%22Desk%22%7D
```

The command must be in `urlhandler.commands`. Any web page can then open the address too, so allow only what may do no harm.

## With MacWatcher

[MacWatcher](https://github.com/hugoh/MacWatcher.spoon2) calls a function of yours. This opens your reminders five seconds after the Mac wakes:

```js
hs.spoons.use("MacWatcher", {
    source: "https://github.com/hugoh/MacWatcher.spoon2/releases/latest/download/MacWatcher.spoon2.zip",
    fn: (watcher) => watcher.whenResume(() => hs.spoons.CommandLayer.executeCommand("quickOpen", { query: "reminders " }), 5),
    start: true,
})
```

## In init.js

This puts the windows back when a display is added, and opens your calendar every day at nine:

```js
const run = (id, args) => hs.spoons.CommandLayer.executeCommand(id, args)

let displays = hs.screen.all().length
hs.screen.on("change", () => {
    const now = hs.screen.all().length
    if (now > displays) run("windows.restoreArrangement", { arrangement: "Desk" })
    displays = now
})

hs.timer.doAt(9 * 60 * 60, 24 * 60 * 60, () => run("quickOpen", { query: "calendar " }))
```

The events are in [Hammerspoon's documentation](https://www.hammerspoon.org/2/main/js/): look for `on` in `hs.screen`, `hs.application`, `hs.wifi`, `hs.power`, `hs.usb` and others.

## Good to know

- Give every argument. For one that is missing the launcher opens and asks, in the middle of what you do. A command that asks if you are sure does so here too.
- What a command [requires](configuration.md#what-a-command-requires) is checked as always, and made true if it can be.
- The id of a command is in the address that "Copy Link" copies, after `command=`.
- The `when` of a command is not looked at. Put your own condition around the call.
