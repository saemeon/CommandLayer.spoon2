# Using the launcher

`alt+space` opens and closes it. Type a few letters and press return.

## Lists and prefixes

Without a prefix, the launcher searches apps, commands and other sources together. A prefix, such as `windows `, opens one list. `?` shows all prefixes, and the [reference](reference.md#prefixes) lists them. A list is also found by its name.

Escape goes back one step, and closes the launcher from the first list. In a list of tiles, backspace does the same.

## Keys

These work while the launcher is open:

| Key | Opens |
| --- | --- |
| `cmd+shift+p`, `cmd+o` | Commands |
| `cmd+p` | Files |
| `cmd+r` | Recent projects, tabs, windows and apps |
| `cmd+.` | Context: actions for the page, selection and window in front |
| `cmd+k` | Actions for the selected row |

All of them can be changed. See [Keys](configuration.md#keys).

## Actions

`cmd+k` shows what can be done with the selected row: a file can be opened with another app, copied or shown in Finder; an app can be quit. "Set Keybinding…" gives a row its own key.

`cmd+.` does the same for what is in front, without a search first. With text selected in any app, it offers to translate it, search for it, read it aloud or ask Claude about it.

You can add [actions of your own](configuration.md#your-own-actions).

## Order of the rows

Typed text orders the rows by match. Among similar matches, what you use often comes first. What you picked for the same letters before counts most: if you pick Terminal for `t`, it comes first for `t`.

## Programs

Some plugins call a program, such as ripgrep or `gh`. The plugin's page in the settings window says which one is missing and how to install it. The [reference](reference.md) says it too.

## Permissions

macOS asks for these when a feature first needs them.

- **Accessibility**: the hotkey, windows and menu items of other apps, and keys sent to an app.
- **Automation**, per app: the browser (tabs), Finder and Terminal.
