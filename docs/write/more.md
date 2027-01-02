# More for your plugin

A plugin can also say what a command needs, show a panel, ask for several values, draw a preview, follow the theme, understand a spoken sentence and keep a password. Each chapter is about one of these. To begin, see [Write a plugin](plugin.md).

## What a command needs

`context` declares what is true on this Mac, and `requires` what has to be true before a command runs. This plugin needs the program `pandoc`, and one of its commands needs the VPN:

```js
context: {
    journalPandocInstalled: { title: "pandoc", instant: true, get: () => cl.host.hasProgram("pandoc"), hint: "brew install pandoc" },
    journalVpnOn: { title: "VPN", get: async () => (await cl.exec("vpn", ["status"])).code === 0, command: "journal.connect", hint: "open the VPN's app" },
},
requires: ["journalPandocInstalled"],
commands: [
    { id: "journal.connect", title: "Connect", category: "Journal", run: () => cl.exec("vpn", ["up"]) },
    { id: "journal.publish", title: "Publish", category: "Journal", requires: ["journalVpnOn"], run: () => { /* … */ } },
],
```

All plugins share the names of context keys, so start yours with the name of the plugin.

- `requires` of the plugin holds for all its commands, and `requires` of a command for that one.
- `command` names the command that makes it true. The launcher runs it, waits, and then runs yours. Without one, the user reads the `hint`.
- `instant: true` is for a `get` that answers at once, without a promise. While such a key is false, the command says what it needs and comes last in the list.
- For a value, write `"speakerSource == 'HDMI'"`. The key's command gets `HDMI` as its argument `value`.

More is in the [plugin reference](reference.md#what-a-command-requires).

## What `run` gives back

Most commands give back nothing. These three things mean something to the launcher:

- **An error that it throws** is shown in an alert.
- **`{ code }` with a number other than 0** says that it failed, as `cl.exec` does. `runCommands` stops there. Nothing is shown, so call `cl.alert` yourself.
- **An object with a `kind`**, such as the file that it made, goes to the next command of `runCommands`.

## A panel: show a state and change it

A panel is a list whose rows show how something is and change it, such as the volume of a speaker. Describe it in the field `panel`; the launcher makes the list, its rows and the commands behind them:

```js
module.exports = (cl) => {
    const lamp = { on: false, level: 50 }
    return {
        name: "lamp",
        panel: {
            title: "Lamp", prefix: "lamp ",
            items: [
                { type: "toggle", id: "power", label: "Power", get: () => lamp.on, set: (on) => { lamp.on = on } },
                { type: "stepper", id: "level", label: "Level", step: 10, min: 0, max: 100, get: () => lamp.level, set: (level) => { lamp.level = level } },
                { type: "action", id: "reset", label: "Reset", run: () => { lamp.level = 50 } },
            ],
        },
    }
}
```

![The panel Keep Awake opens, and a time is picked](https://saemeon.github.io/CommandLayer.spoon2/example-keepawake-1.svg)

- `get` answers at once. To read the state from outside, such as from a device, give the panel a function `refresh`, and `every` for how many seconds until it reads again.
- When the state changes by itself, call `cl.invalidate()`, and an open list shows it.
- `type` is `status`, `toggle`, `choice`, `stepper`, `action`, `sub`, `each`, `group` or `from`. What each one takes is in the [plugin reference](reference.md#panel).

## Asking for several values

`form.open` shows one window with a field for each question. It gives the answers by name, or nothing when the form was left:

```js
const answers = await cl.executeCommand("form.open", {
    title: "New Note",
    fields: [{ name: "title", placeholder: "Title" }, { name: "kind", placeholder: "Kind", options: ["Idea", "Task"] }],
})
```

`value` stands in a field at first. A field with `optional: true` may stay empty. One with `multiline: true` has several lines: `return` sends the form, and `shift+return` begins a new line. `note` is a line below the fields, and `button` names the button, which is "Run" otherwise.

## Preview

`previews` gives what is shown beside the list for a kind of row: `{ text }`, `{ image: path }` or `{ icon }`. The user switches it on with `quickOpen.preview`. All plugins share the names of kinds, and the last preview for a kind counts, so give your rows a kind of their own.

```js
previews: { journalNote: ({ path }) => ({ text: cl.host.fs.read(path) }) },
```

## Follow the theme

What you draw can have the colours of the launcher's list. `cl.theme()` gives the theme that the user chose, with the colours of their `quickOpen.style` over it. Hand it to a Spoon that has an option `theme`, as those of [Spoons2](https://github.com/saemeon/Spoons2) do:

```js
run: () => { hs.spoons.KeyPanel.create({ title: "Tea", rows, theme: cl.theme() }).show() },
```

- Ask for it each time you open something, so a change in the settings shows at once.
- It is `{ extends, colors }`. `extends` is the name of a theme, a theme itself, or `{ dark, light }`. `colors` has only the colours that the user set.
- The Spoon finds the theme by its name, and picks dark or light. A name that it does not know makes it throw: catch that, tell the user with `cl.alert`, and go on without `theme`.
- A [presenter](reference.md#presenter) gets the same as `view.theme`.
- It is there without RichChooser, the Spoon that draws the list, too.

## A matcher for what you say

A matcher finds rows for a spoken sentence. It is a command that gets `{ text, guesses }`: the sentence as it was heard, and what else it may have been. It returns `{ rows, certain }`, the best row first, or nothing. With `certain: true` a single row runs at once; otherwise the user sees the list and picks. Each matcher prepares the sentence as it needs it.

```js
commands: [{
    id: "journal.match", title: "Find a Note in What Was Said", palette: false, after: "stay",
    run: ({ text }) => {
        const name = /^note (.+)/i.exec(text)?.[1]
        return name && { rows: [{ label: `New note: ${name}`, command: "journal.create", args: { name } }], certain: true }
    },
}, {
    id: "journal.create", title: "New Note", category: "Journal", args: { name: { text: true } },
    run: ({ name }) => { /* … */ },
}],
```

Add it to the order: `"voice.matchers": ["voice.matchName", "voice.matchList", "journal.match", "voice.matchPrefix"]`. Put `"fm.match"` last if the plugin Do What I Say is on.

## Keys and passwords

A key, a token or a password does not belong in `settings.json`. Declare it as a setting with `secret: true`, and read it with `cl.secrets.get`:

```js
module.exports = (cl) => ({
    name: "weather", displayName: "Weather",
    configuration: {
        token: { type: "string", secret: true, description: "The token from your account's page." },
    },
    commands: [{
        id: "weather.show", title: "Show Weather",
        run: async () => {
            const token = await cl.secrets.get("token")
            if (!token) return cl.executeCommand("weather.setToken")
            const input = `header = "Authorization: Bearer ${token}"\nurl = "https://example.com/today"\nmax-time = 10\n`
            const { stdout } = await cl.exec("/usr/bin/curl", ["--silent", "--config", "-"], { input })
            cl.alert(stdout)
        },
    }],
})
```

- The launcher adds two commands, here `Set Token…` (`weather.setToken`) and `Remove Token` (`weather.removeToken`), and buttons for both in the settings window. macOS asks for the value in a dialog that hides it.
- The value is in macOS's Keychain. It is in no file, and `cl.setting` does not give it. If a user writes it into `settings.json`, they see a mistake that does not repeat it.
- A secret is a setting of its own, with `type: "string"` and no `default`. It cannot be a part of a list or an object.
- Read it when you need it, and do not keep it, show it or log it. [`plugins/todoist.js`](../../CommandLayer.spoon2/plugins/todoist.js) is a real example.
- Do not put it into the arguments of a program, where other programs see it. Give it to `curl` as input, with `--config -`, as here.
- **Every Spoon and every plugin that you load can read what Hammerspoon keeps in the Keychain.** Load only those that you trust. Other apps cannot read it.
