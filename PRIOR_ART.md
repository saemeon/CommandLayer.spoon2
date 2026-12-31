# Prior art and credits

Command Layer is made of other people's ideas. This page says what each project does and what
came from it. None of them endorses this one.

The code of others in the Spoon is [fzf-for-js](https://github.com/ajitid/fzf-for-js)
(Ajit, BSD-3-Clause), which matches, and [jsonc-parser](https://github.com/microsoft/node-jsonc-parser)
(Microsoft, MIT), which reads the files with their comments. Their licences are in
`CommandLayer.spoon2/lib/`. The repository's tooling is
[Spoons2Template](https://github.com/Hammerspoon/Spoons2Template). All else was read, not copied.

The [first version](https://github.com/saemeon/CommandLayer.spoon), for Hammerspoon 1, has a
[longer list](https://github.com/saemeon/CommandLayer.spoon/blob/main/PRIOR_ART.md) that compares
launchers in detail. Its ideas came along to this one.

## The model

- **[Visual Studio Code](https://github.com/microsoft/vscode)** (Microsoft, MIT). The shape, on
  purpose and by name: commands with ids, a palette whose prefixes choose the picker, `when`
  clauses, `settings.json`, `keybindings.json` with keys in a row, `tasks.json`, and icon themes.
  The names of its [codicons](https://github.com/microsoft/vscode-codicons) are an icon theme here.
- **[Hammerspoon](https://www.hammerspoon.org)** (MIT). The platform. Everything here is a
  dispatcher on top of it.

## Panels and keys

- **[MenuHammer](https://github.com/FryJay/MenuHammer)** (Darin, MIT). Menus in the manner of
  Spacemacs, for Hammerspoon 1: one key per item, submenus, delete to go back, items that keep
  the menu open. From it: the mark on what leads to another panel, the delay that does not hold
  the keys back, and the warning about a letter used twice.
- **[Spacemacs](https://github.com/syl20bnr/spacemacs)** and
  **[which-key](https://github.com/justbur/emacs-which-key)** (Emacs),
  **[which-key.nvim](https://github.com/folke/which-key.nvim)** (Neovim) and
  **[vscode-which-key](https://github.com/VSpaceCode/vscode-which-key)**. A tree of keys, and a
  guide that shows what can follow. From them: the tiles of a key sequence, their delay, named
  groups, and the Home list.
- **[Transient](https://github.com/magit/transient)** (Emacs). Shows which keys keep a menu open;
  the pin on a tile.
- **[hs_menu-gt](https://github.com/dmgerman/hammer2spoons)** (dmgerman). A grid of tiles with a
  letter each, for Hammerspoon 2, which also drives a Stream Deck. The key panel has the same look.
- **[LeaderKey](https://github.com/mikker/LeaderKey.app)** and
  **[spacehammer](https://github.com/agzam/spacehammer)**. Trees of keys for macOS.

## Launchers

- **[Alfred](https://www.alfredapp.com)**. Actions on a selection, and searches offered when
  nothing matches.
- **[Raycast](https://www.raycast.com)**. One list for everything, and the layout of the
  settings window; its extensions are reached through deeplinks.
- **[Quicksilver](https://qsapp.com)** and **[LaunchBar](https://www.obdev.at/products/launchbar/)**.
  First the thing, then what to do with it.
- **Seal** (Chris Jones), in the [official Spoons](https://github.com/Hammerspoon/Spoons). A launcher
  on Hammerspoon's chooser with plugins.
- **[martillo](https://github.com/sjdonado/martillo)**,
  **[Hammerflow](https://github.com/saml-dev/Hammerflow.spoon)** and
  **[Ki](https://github.com/andweeb/Ki)**. Three other ways to build a launcher on Hammerspoon.

## Algorithms and tools

- **[fzf](https://github.com/junegunn/fzf)**: how text matches.
- **[zoxide](https://github.com/ajeetdsouza/zoxide)**: how use counts in the order of rows.
- The tools that do the work are named by the plugins that route to them. The Spoons of
  [awesome-hs2](https://github.com/hugoh/awesome-hs2) showed what others built for Hammerspoon 2.
