<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Other Spoons

Runs the actions of the other Hammerspoon Spoons you have loaded. In the settings you can add more of what a Spoon can do, and change how it is set up.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/spoons.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Other%20Spoons%3A%20)

<!-- Written by hand from here on. -->

The actions that a loaded Spoon exports in `bindings` are in the first list by themselves, and **Spoons** lists only them. `spoons.skip` leaves a Spoon out. A Spoon can also bring lists, prefixes and settings of its own, as [a plugin](../writing-plugins.md#if-you-write-a-spoon). For anything else a Spoon can do, use the setting `spoons.methods`:

```json
"spoons.methods": [
    { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] },
    { "title": "Emoji Rain…", "spoon": "ScreenEffects", "method": "play", "args": ["emoji", { "text": "${query}" }] }
]
```

The first starts a countdown of 25 minutes. The second asks for a text first and puts it where `${query}` is: type 🎈, and balloons fall.

A property of a Spoon that is a text, a number or on and off is a setting too, on the page Other Spoons of the settings window:

```jsonc
"spoons.ScreenEffects.concert": "The Otters"
```

- It wins over the `config` that `init.js` gives the Spoon. Without it, the Spoon has its own value again.
- What the property is for is in the Spoon's documentation, since Hammerspoon does not tell.
- Some Spoons read a property only when they start. Give those their value in `init.js`.
- A property whose name looks like a password, a token or a key is left out. The values of the others are written into `settings.schema.json`, as every default is.

<!-- Written by hand up to here. -->

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Spoons |  | What the other Spoons you have loaded can do. | `spoons` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `spoons.methods` |  | Rows for methods of Spoons. A row calls a method, or shows what list returns and calls pick with the value you choose, then args. |
| `spoons.skip` | `["CommandLayer","TextCapture"]` | Spoons whose actions are not offered, such as one that has a plugin of its own. |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `spoonAction`, `spoonMethod`, `spoonTextMethod`, `spoonList`.
- `spoons.run` with `{ spoon, action }`, `spoons.call` with `{ spoon, method, args, fallback }`; `spoons.callWithText` and `spoons.pickFrom` take a row of `spoons.methods`.

<!-- Written by hand up to here. -->
