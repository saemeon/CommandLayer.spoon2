# Write a Spoon

A [Spoon](https://www.hammerspoon.org/2/main/js/spoons-guide.html) is a program of its own for Hammerspoon, and works without the launcher too. Write one for what no tool does yet, and [a plugin](plugin.md) to connect a tool that is there.

## If you write a Spoon

A Spoon whose actions are enough needs no plugin: the launcher lists what it exports in `bindings`. Beside `pressed`, the launcher reads three fields. Hammerspoon knows `message` and ignores the other two.

```js
bindings: {
    confetti: {
        pressed: () => play("confetti"),
        message: "Confetti",
        icon: { symbol: "sparkles" },
        keywords: ["party", "celebrate"],
    },
},
```

- `message`: the title of the command, shown after the name of the Spoon. Without one, the name in `bindings` is written as words.
- `icon`: `{ symbol }`, `{ app }`, `{ file }` or `{ path }`, as in a row of a plugin.
- `keywords`: other words that find it.

For a list, a [panel](more.md#a-panel-show-a-state-and-change-it), a prefix, a ranker (what orders the rows) or a question of its own, let the Spoon bring a plugin in the field `commandLayer`. It is the same declaration as in a file, and the launcher loads it when the Spoon is loaded:

```js
module.exports = {
    lamps, turnOn,
    commandLayer: (cl) => ({
        name: "lamp",
        commands: [{
            id: "lamp.on", title: "Lamp On",
            args: { lamp: { title: "Lamp", options: () => lamps().map((lamp) => ({ label: lamp.name, value: lamp.id })) } },
            run: ({ lamp }) => turnOn(lamp),
        }],
    }),
}
```

- Keep what the Spoon does apart from how it looks in the launcher. `commandLayer` calls the Spoon; the rest of the Spoon does not know the launcher, and works without it.
- The plugin has its settings, its switch and its page in the settings window, like any other.
- A Spoon for several services can bring a plugin for each: `commandLayer: [(cl) => plex(cl), (cl) => radarr(cl)]`.
- The actions in `bindings` stay in the list too, and the texts, numbers and switches of the Spoon are [settings of the plugin Other Spoons](https://saemeon.github.io/CommandLayer.spoon2/plugin-spoons.html), also without a plugin of their own.
- It does not matter whether the Spoon is loaded before or after the launcher.
- A name is used once. The first plugin with a name keeps it, in [the order of loading](../use/how-it-works.md#loading), and a second one is shown as a problem.

## From a plugin to a Spoon

Ask: would someone use this with a key, without the launcher? Then write that part without `cl`, as functions that call `hs` and give back a value. The plugin only connects them to the launcher. Such a part can become a Spoon at any time. A plugin that only lists things or passes them on needs none of this.

Here is a Spoon that keeps the Mac awake. `Caffeine.spoon2/init.js` does the work and does not know the launcher:

```js
let timer = null
let held = null
let changed = () => {}

const spoon = module.exports = {
    display: true,
    bindings: { toggle: { pressed: () => { held ? stop() : start() }, message: "Keep Awake" } },
    commandLayer: (cl) => require("./commandlayer.js")(cl, spoon),
    start, stop, isOn: () => held !== null, onChange: (fn) => { changed = fn }, shutdown: stop,
}

function start(minutes) {
    stop()
    const kind = spoon.display ? "display" : "systemIdle"
    if (!hs.power.preventSleep(kind)) return false
    held = kind
    if (minutes) timer = hs.timer.doAfter(minutes * 60, stop)
    changed()
    return true
}

function stop() {
    timer?.stop()
    timer = null
    if (held) hs.power.allowSleep(held)
    held = null
    changed()
}
```

`Caffeine.spoon2/commandlayer.js` is the plugin:

```js
module.exports = (cl, caffeine) => {
    caffeine.onChange(() => cl.invalidate())
    return {
        name: "caffeine", displayName: "Caffeine",
        description: "Keeps the Mac awake.",
        panel: { title: "Caffeine", prefix: "caffeine ", items: [
            { type: "toggle", id: "toggle", label: "Keep Awake", get: caffeine.isOn, set: (on) => { on ? caffeine.start() : caffeine.stop() } },
            { type: "action", id: "hour", label: "Keep Awake for an Hour", run: () => { caffeine.start(60) } },
        ] },
        dispose: () => caffeine.onChange(() => {}),
    }
}
```

What changes on the way:

| In the plugin | In the Spoon |
| --- | --- |
| `cl.host.…` | `hs.…` |
| `cl.alert(text)` | Give back a value or throw an error, and let the plugin show it |
| `cl.invalidate()` | Call a function that the plugin gives, as `onChange` here |
| `cl.setting(name)` | A property, or an argument |
| `cl.exec(program, args)` | `hs.task` |

For a web request there is `hs.http`. It has no time limit, so for a server at home use `curl` through `hs.task`.

A Spoon needs a `spoon.json` too: see [Hammerspoon's guide](https://github.com/Hammerspoon/Spoons2Template). [WiiM](https://github.com/saemeon/Spoons2#wiim), [Timers](https://github.com/saemeon/Spoons2#timers) and [MediaStack](https://github.com/saemeon/Spoons2#mediastack) are larger examples of the same form.

### A page for your Spoon

The website lists the [Spoons](https://saemeon.github.io/CommandLayer.spoon2/extensions.html#spoons) that [awesome-hs2](https://github.com/hugoh/awesome-hs2) has accepted and that add something to the launcher: an action in `bindings`, or a plugin. A Spoon that exports `commandLayer` gets a page of its own. To fill it, write a comment at the top of its `commandlayer.js`, in [the same form as in a plugin](plugin.md#describe-it-in-the-file):

```js
/**
 * ## Before you start
 *
 * - Allow Notifications, to see when it ends.
 *
 * ## How to use it
 *
 * `caffeine ` opens the switch. Press `return` to keep the Mac awake.
 */
```

- The page has this text, then the commands, lists and settings of the Spoon.
- The website reads your files and does not run them. So it shows only what is written out: a `title: "Keep Awake"`, but not a title that a function makes. It finds the file by the `require` in your `init.js`.
- HTML is shown as text. A link has to start with `https://`.
- To show a picture, put it into the folder of your Spoon and name it in the text: `![Balloons rise over the screen](pictures/balloons.jpg)`.
- The website reads your Spoon at least once a week, so a change can take a week to show.
