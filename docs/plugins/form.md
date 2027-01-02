<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/form.js. -->

# Forms

Asks for several values in one window, when a command, link, script or task of yours needs more than one. When this is off, the launcher asks one after the other.

Version 0.2.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/form.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Forms%3A%20)

## Changelog

- 0.2.0 (2027-01-02): A field can have a value at first, and can be optional.

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- `form.open` with `{ title, fields: [{ name, placeholder, options, value, optional }] }` gives the answers by name, or nothing when it was left. `value` stands in the field at first, and an `optional` field may stay empty. `lib/fill.js` uses it for more than one question, and for one with either of these.
