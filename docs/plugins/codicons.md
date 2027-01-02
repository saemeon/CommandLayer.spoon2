<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/codicons.js. -->

# Codicons

Gives the rows VS Code's icons in place of Apple's SF Symbols, once you choose codicons in the setting quickOpen.iconTheme. Lists all icons, to copy a name.

Version 0.2.0 · changed 2027-01-02

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/codicons.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Codicons%3A%20)

## Before you start

- It can use the Codicon font: `brew install --cask font-codicon`.

## Commands

| Command | Id |
| --- | --- |
| Copy Icon Name | `codicons.copyName` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Icons |  | The icons a plugin or a list can use. Return copies the name. | `icons` |

## Changelog

- 0.2.0 (2027-01-02): Other plugins can use its symbols for an icon that is given by its name in VS Code.

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Voice](voice.md) · [Welcome](welcome.md)

## For keys and plugins of your own

- Kinds of rows: `icon`.
- The icon theme `codicons`, the **Icons** picker, `codicons.copyName`, `codicons.showTable` (writes one HTML page of every icon through `host.pages.write(name, text)` and opens it).
