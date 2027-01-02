# Using the launcher from outside

Your shortcuts, scripts and other Spoons can use the launcher too:

- [Before you start](#before-you-start)
- [The address of a command](#the-address-of-a-command)
- [Commands on an event](#commands-on-an-event)
- [A button on the desktop](#a-button-on-the-desktop)
- [From the command line and with an agent](#from-the-command-line-and-with-an-agent)
- [A question from a script](#a-question-from-a-script)

## Before you start

A command from outside runs by its id, as with a key.

- **Give every argument.** For a missing one the command takes what is in front, such as the window, or the launcher opens and asks. A command that asks if you are sure does so here too.
- What a command [requires](configuration.md#what-a-command-requires) is checked as always, and made true if it can be.
- The `when` of a command is not looked at. Put your own condition around the call.
- You find the id with "Copy Link" under `cmd+k`: it is in the address after `command=`. This needs the plugin of the next section.

## The address of a command

Each command can have an address. Whatever opens it runs the command: a shortcut, a script, or an app for keys and buttons. This one puts back the arrangement `Desk`:

```text
hammerspoon2://commandlayer?command=windows.restoreArrangement&args=%7B%22arrangement%22%3A%22Desk%22%7D
```

The arguments are `{"arrangement":"Desk"}`, encoded as an address needs it.

1. Switch on the plugin URL Handler, which is [off at first](using.md#plugins-that-are-off).
2. Press `cmd+k` on a command and choose "Copy Link". If the command is not allowed yet, the launcher asks, and adds it to the list `urlhandler.commands`.

Only the commands in this list run. Any web page can open such an address too, so allow only what may do no harm.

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

1. Switch on the plugin URL Handler, which is [off at first](using.md#plugins-that-are-off).
2. Press `cmd+k` on a command and choose "Create Apple Shortcut". The launcher asks, allows [the address of the command](#the-address-of-a-command), and opens the Shortcuts app with a shortcut that runs it.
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

This puts the windows back when a display is added, and opens your calendar every day at nine:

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

A widget of Apple's Shortcuts can run a command with a click. [Make a shortcut for the command](#with-shortcuts), then [add the widget of Shortcuts](https://support.apple.com/guide/shortcuts-mac/run-shortcuts-from-a-widget-apd029b36d05/mac) to your desktop or to Notification Center, and choose the shortcut in it. A large widget shows a folder of shortcuts.

## From the command line and with an agent

A terminal, a script or a coding agent such as Claude Code can run the commands of the launcher. There are two ways:

| | Limited: the address | Full: `hs2` |
| --- | --- | --- |
| Can run | the commands in `urlhandler.commands` | every command, and any JavaScript in Hammerspoon |
| Switched on with | the plugin URL Handler | `hs.ipc.start()` in your `init.js` |
| Tells the caller how it went | no | no |

Use the address, above all for an agent. The list limits an agent only while `hs2` is off, and only if it cannot write your `settings.json`, where the list is.

### The limited way

`open` opens [the address of a command](#the-address-of-a-command). This adds a reminder, once `calendar.addReminder` is in the list. `jq` encodes the arguments:

```bash
args='{"text":"Call Anna & Ben tomorrow at 9"}'
open "hammerspoon2://commandlayer?command=calendar.addReminder&args=$(printf %s "$args" | jq -sRr @uri)"
```

- `args` is a JSON object. Leave `&args=…` out for a command that needs none.
- The address that "Copy Link" copies has arguments only when the item has some. Otherwise look in the table [What the shipped plugins give to others](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), or at `args` in the code of the plugin.
- Nothing comes back. The caller cannot read a list, and does not learn if the command worked. You see a message on the screen when an address is refused, and for most failures of a command.

### The full way

`hs2` is the command line tool of Hammerspoon 2. With it, a program runs JavaScript inside Hammerspoon.

> [!WARNING]
> `hs2` gives every program that can run it full control of Hammerspoon, and so of much of your Mac. There is no list of what is allowed, and macOS does not ask again. This is also true for an agent, which a page or a file that it reads can mislead.

It is off until your `init.js` has `hs.ipc.start()`. `hs.ipc.installBinary("/opt/homebrew/bin")`, run once in Hammerspoon's console, installs the command. [Hammerspoon's page on `hs.ipc`](https://www.hammerspoon.org/2/main/js/hs.ipc.html) has the details. Then this runs a command:

```bash
echo "hs.spoons.CommandLayer.executeCommand('calendar.addReminder', { text: 'Call Anna tomorrow at 9' })" | hs2 --no-prompt
```

It does not wait for the command, so it prints neither its answer nor its failure. To get an answer, see [a question from a script](#a-question-from-a-script).

To switch it off again, take `hs.ipc.start()` out and reload Hammerspoon.

### Tell your agent

Put this into the `CLAUDE.md` of your project, or into `~/.claude/CLAUDE.md` for all of them, and name the commands that you allow:

```markdown
## Command Layer
- To run a command of my launcher, use only: open "hammerspoon2://commandlayer?command=<id>&args=<JSON object, percent-encoded>"
- Allowed: calendar.addReminder with {"text": "…"}.
- Ask me before you run any other command, or one of these in a way I did not ask for.
- Never run hs2, and never change urlhandler.commands or other settings of the launcher.
- Nothing comes back. Do not say that it worked; say what you sent.
```

An agent can still ignore this. It is a request, and the list in `urlhandler.commands` is the lock.

## A question from a script

A shell script can ask you something in the launcher, with a list or a field, and go on with your answer. It uses `hs2`, the command line tool of Hammerspoon 2:

```bash
answer=$(mktemp)
echo "hs.spoons.CommandLayer.executeCommand('quickOpen.input', { placeholder: 'Which branch', options: ['main', 'test'] }).then((a) => hs.fs.write('$answer', JSON.stringify(a ?? null)))" | hs2 --no-prompt > /dev/null
until [ -s "$answer" ]; do sleep 0.1; done
cat "$answer"
```

- It prints your choice, such as `"test"`, or `null` if you close the launcher.
- Without `options` you type a text.
- `hs2` does not wait for an answer, so the answer goes through a file.
- `hs2` has to be switched on, and it gives programs much control: see [the full way](#the-full-way).

In `init.js` or in a Spoon it is shorter:

```js
const branch = await hs.spoons.CommandLayer.executeCommand("quickOpen.input", { placeholder: "Which branch", options: ["main", "test"] })
```
