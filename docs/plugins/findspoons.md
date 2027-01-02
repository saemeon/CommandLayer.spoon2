<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Find Spoons

Lists the Spoons for Hammerspoon 2 that are on GitHub, and marks the ones you have loaded. Opens the page of one, or copies the line that loads it. Installs nothing. The list is that of awesome-hs2, by the topic hammerspoon2-spoon.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/findspoons.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Find%20Spoons%3A%20)

<!-- Written by hand from here on. -->

**Find Spoons** lists the Spoons on GitHub that carry the topic [hammerspoon2-spoon](https://github.com/topics/hammerspoon2-spoon), with what each does, and marks those you have loaded. The project [awesome-hs2](https://github.com/hugoh/awesome-hs2) collects them twice a month, and the launcher reads its data. It goes by the name, so another Spoon of the same name is marked too. A pick opens the page of the Spoon. "Copy Line for init.js", under `cmd+k`, copies the line that installs and loads it, such as `hs.spoons.use("ColorPicker", { source: "treyg/hs2-spoons" })`.

- **Read the code of a Spoon before you load it.** A Spoon can do all that Hammerspoon can: read your screen, press keys, run programs. Nobody has reviewed these Spoons.
- The rows are everything that was found, also examples and Spoons that awesome-hs2 has not accepted for its own page. Archived ones and those that cannot be installed are left out.
- The launcher installs nothing and does not change your `init.js`. You paste the line there yourself. The page of the Spoon says whether it also needs hotkeys, settings or `start: true`.
- A Spoon has no such line when its name and its folder on GitHub do not match. Its page says how to install it.
- The list is fetched from GitHub when you open it, and kept for a day or until Hammerspoon reloads.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Copy Line for init.js | Copies the line that installs and loads the Spoon. | `findspoons.copyLine` |
| Open Page |  | `findspoons.openPage` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Find Spoons |  | The Spoons on GitHub with the topic hammerspoon2-spoon, as awesome-hs2 found them. A pick opens the page of one. | `findspoons` |

## What leaves this Mac

The list is fetched from GitHub when you open it. Nothing about you is sent with the request.

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `communitySpoon` (with `url`, and `line` where the folder has the Spoon's name).
- `findspoons.openPage`, `findspoons.copyLine` with `{ spoon }` (an item); the source `findspoons.list`, read from `data/catalog.json` of awesome-hs2 when its picker opens. It installs nothing.

<!-- Written by hand up to here. -->
