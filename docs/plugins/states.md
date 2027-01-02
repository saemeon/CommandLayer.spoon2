<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# States

Shows what is on or off on this Mac as far as commands need it, such as a VPN or the source of a speaker, and switches it. Also shows which programs are there.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/states.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=States%3A%20)

<!-- Written by hand from here on. -->

**States** lists what can be switched on or set, such as Tailscale or the source of a WiiM speaker, and how it is now. A pick changes it, or asks for the value. The same list has the programs that the plugins need, and whether each is there.

A command can require a state: "Watch" can need Tailscale on and the speaker on HDMI. The launcher then sees to that first. When it does not work, the command does not run and you are told why. You say which command requires what in the [settings](../configuration.md#what-a-command-requires).

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| States | `states.change` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| States |  | What can be switched on or set before a command runs, and how it is now, then the programs and other things that commands need. | `states` |

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [Voice](voice.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- A panel over `cl.getStates()`.

<!-- Written by hand up to here. -->
