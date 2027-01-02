# Something does not work

Look for what you see. The causes are in the order in which to check them. `Show Problems` comes first in any case: it opens the list of every mistake in your files and plugins. It is also in the launcher's menu in the menu bar.

If you have plugins of your own, run `Reload without Your Own Extensions`. If the fault is gone then, one of them causes it. `Command Layer: Reload` brings them back.

## Nothing happens on alt+space

1. Hammerspoon 2 has to run. Open it, and click its icon in the Dock: its console says what went wrong.
2. Choose Open Launcher from the launcher's menu in the menu bar. If that opens it, another app has the key. [Give the launcher another one](../configure/keys.md).
3. If the launcher has no menu in the menu bar, your `init.js` does not load it. Compare the file with [the lines to install it](install.md#install), then quit Hammerspoon 2 and open it again.

## A command is not in the list

1. **Its plugin is off.** A few are off by default. [Find out which, and switch one on](../extensions/spoons.md#switch-a-plugin-on-or-off).
2. **A program or a Spoon is missing.** Without its program, a command is at the end of the list and says "Needs …". Pick it to see how to install the program. The commands of a Spoon are there only once [the Spoon is loaded](../extensions/spoons.md#load-a-spoon).
3. **It makes no sense now.** `Quit` is there only for an app that runs, and a command on the selected text only if a text is selected. Some commands are only under `cmd+k` on a row of the right kind.
4. **You left it out.** See if it is in `quickOpen.without`, or in `without` of [the list](../configure/lists.md#leave-something-out). Type `>` and its name: if it is there, it is missing only in the first list.
5. **Another profile is active.** Each [profile](../configure/settings.md#profiles) has its own settings and tasks. `Switch Profile…` shows yours.
6. **It is your own, and has a mistake.** A plugin, a task or a snippet with a mistake is left out. `Show Problems` names it.

## A key does nothing

1. Run `Explain Key…` and type the key. It lists what the launcher has for it, the entry that counts first at the top, and says which one runs, which condition is not true, and what was taken away.
2. Without `"global": true` a key works only while the launcher is open.
3. A `when` that is not true stops it without a message. `Inspect Context Keys` shows each value now. Conditions on a row, such as `viewItem`, are true only while such a row is highlighted.
4. Another app or macOS can have the same key. Try the command with a key that no app uses, such as `ctrl+alt+cmd+j`.
5. A modifier by itself, such as `shift shift`, and the keys `space`, `backspace`, `left` and `right` need [the permission to control other apps](install.md#permissions).

## A setting has no effect

1. A value with a mistake is ignored, and the default counts. `Show Problems` names it.
2. If a setting is in the file twice, the last one counts, and no message says so. This happens most with `"pickers"`.
3. The file may belong to another [profile](../configure/settings.md#profiles). `Open Settings (JSON)` opens the one that counts.
4. A change to a plugin or to `init.js` needs `Hammerspoon: Reload`.

## A list is empty

1. macOS may not let Hammerspoon read what it lists. See [Permissions](install.md#permissions). After you allow a folder, quit Hammerspoon 2 and open it again.
2. Some lists find something only once you type, such as the text search.
3. A program that the list asks may have failed. Hammerspoon's console says so: run `Show Logs`.

## A command runs, and nothing happens

1. Windows, menus of other apps, and keys sent to an app need [the permission to control other apps](install.md#permissions). After an update of macOS or Hammerspoon, look if it is still on.
2. If a program ends with an error, not every command says so. Run the same line in a terminal to see the error.
3. While you type a password, macOS keeps other programs from pressing keys. Leave the password field first.

## The list looks plain

The themes, the layouts and the grid need the Spoon [RichChooser](https://saemeon.github.io/CommandLayer.spoon2/plugin-richchooser.html). [Load it](../extensions/spoons.md#load-a-spoon) in `init.js`. If it is loaded, see if `quickOpen.presenter` says `chooser` in your settings.

## It is something else

[Report it](https://github.com/saemeon/CommandLayer.spoon2/issues/new). Say what you did, what happened, and what you expected. Add the version of the launcher, which is on the page About of the settings window, the version of macOS, and what `Show Problems` and Hammerspoon's console say. Take out what is private first.
