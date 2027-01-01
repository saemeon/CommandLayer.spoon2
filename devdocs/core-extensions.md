# Five extensions of the core

A plan, one part at a time. What is built moves to [design.md](design.md), and its reasons to [log.md](log.md).
The model stays: items with a kind, commands whose arguments accept a kind, lists, context keys.

| | What a person sees | New in the contract | State |
|---|---|---|---|
| 1. Pass a result on | `runCommands` can resize a picture and send the new one | a rule for what `run` returns | built, 0.141.0 |
| 2. Send the text | the typed text goes to a command, also when rows match | one command, `quickOpen.sendText` | built, 0.143.0 |
| 3. A modifier as a key | `shift shift` or `rightcmd` opens the launcher | two more spellings of a key | built, 0.142.0 |
| 4. A grid | icons or screenshots in columns | nothing for a plugin; a presenter named `grid` | built here, 0.145.0; its tiles are in RichChooser |
| 5. Several items | mark rows, then act on all | `canPickMany: true` on an argument | built, 0.144.0 |

## 1. Pass a result on

`run` returns nothing, `{ code, stdout, stderr }`, a value, or an item: an object with a `kind`. In `runCommands` the next
command gets an item as if it had been picked, and its argument takes it by kind.

- An argument that the step names itself stays as it is written.
- An item of another kind is left aside, and the command takes what it takes without one.
- An item of the right kind that the command cannot use, by its `when`, stops the sequence. Nothing else is taken in its place.
- Only the next command gets it, not the one after.
- A command that returns an item has to return a `code` when it fails. Otherwise the next one would act on the Finder selection.

May break: a command that returns an object with a `kind` for another reason. No shipped one does.

## 2. Send the text

Type `berlin`, press `shift+cmd+k`, and a small panel opens over the list: `Send "berlin" to…`. You search in it, and return runs
the row with the text. It lists:

- the commands that take an item of kind `text`, as `cmd+k` on selected text does
- the commands that take typed text, such as Install Package
- the rows that run such a command, such as a quicklink

What had to be settled:

- A command that needs another argument asks for it, as always. The text is given already.
- A command whose `validate` refuses the text is not listed. One whose check needs an earlier answer is listed, and asks.
- `quickOpen.fallbacks` changes only what is offered when nothing matches. This panel has every command.

May break: nothing. There is no prefix `send `: the rest of the line would be the text, so the field would not be free to search for
the command.

## 3. A modifier as a key

`"key": "shift shift"` is a double tap, in VS Code's spelling (its release 1.54). `"key": "rightcmd"` is one tap. VS Code has no
single tap.

- It runs when the modifier is let go, and only if no other key and no click came between. A tap is shorter than 0.3 seconds, and so
  is the pause between two.
- `leftcmd`, `rightalt` and the like name one side. This makes a single tap useful, as `cmd` alone is touched by accident.
- It is for `keybindings.json`, with or without `global`, and with `when`.
- macOS gives such keys to no hotkey, so Hammerspoon listens to the keyboard, only when such a key is set. It is told of every key
  press and click, since that is how it knows that the modifier was used for another key, and it looks only at the modifiers. It needs
  the permission that macOS calls Accessibility or, in newer versions, by another name. While Secure Input is on, a tap does nothing.

May break: nothing. `shift shift` was "does not read" before.

## 4. A grid

A list names `"presenter": "grid"`, as it can name `keyPanel` today. The rows, the search and the order stay the same; only the
drawing changes. Without what draws it, it is a plain list.

- New for the kernel: a list that is reached by its prefix is then drawn by its own presenter, if that one takes typing. Today
  typing a prefix goes on in the same list.
- Left and right move in the grid, so they no longer move in the text while it is shown.
- First lists: `icons ` and `screenshots `.

RichChooser draws it, as it has the field, the themes and the highlight. That is work in the repository Spoons2. Drawing it here would
write much of RichChooser again.

## 5. Several items

`tab` marks the highlighted row, and the list stays. It is an entry of the keybindings, so a person can change it. With marks, `cmd+k` shows only the actions that take all of them.

- `canPickMany: true` on an argument, the name in VS Code's quick pick: `run` then gets a list, also for one item, so a command has one case to write.
- A command without it is not offered for several. Nothing is run once for each item in secret.
- Marks stay while you type, and go with the level. They are not saved.
- The view has `picked` on a row, and its description a ✓.
- An item with `paths`, such as a Finder selection, stays as it is. The file commands take both.
- A new contract tag is for the owner to set.

May break: nothing for a plugin without it. It is the largest change, as it touches the session, `accepts`, the argument loop and
each presenter.

Return with marks opens the actions, so nothing runs by surprise.
