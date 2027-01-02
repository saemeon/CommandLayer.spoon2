<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Selected Text

Uses the text that is selected in any app: looks it up, searches the web for it, copies it or adds it to what you copied. Look Up opens the Dictionary app.

[Text](../plugins/README.md#text) · [Source](../../CommandLayer.spoon2/plugins/selection.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Selected%20Text%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read the selected text.

<!-- Written by hand from here on. -->

## Collecting quotes

"Append to Clipboard" adds the selected text to the text that you copied, so several quotes from a paper can be pasted at once. Copy the first one with `cmd+c`, then select the next and append it, and so on. To start afresh, copy with `cmd+c` again. Give it [a key](#a-key-and-the-separator), and it works without the launcher.

- A blank line stands between two texts. `selection.appendSeparator` changes that.
- The result is plain text: the formatting of the first copy is gone.
- It changes nothing, and says why, when nothing is selected, when you copied files or a picture, and when the copy is a private one of a password manager. A selection can have 50,000 characters.
- Some apps do not tell macOS what is selected. There it says "No text selected".
- A clipboard history such as Maccy keeps every step: the first quote, the first two, and so on.

## A key and the separator

[Append to Clipboard](#collecting-quotes) has no key at first. This one, in `keybindings.json`, works in every app:

```json
{ "key": "ctrl+alt+c", "command": "selection.appendToClipboard", "global": true }
```

What stands between two texts is a setting, a blank line at first. `\n` is a new line:

```json
"selection.appendSeparator": "\n\n---\n\n"
```

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Append to Clipboard | Adds the selected text to what you copied. | `selection.appendToClipboard` |
| Copy |  | `selection.copy` |
| Look Up |  | `selection.lookUp` |
| Search the Web |  | `selection.searchWeb` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `selection.appendSeparator` | `"\n\n"` | What Append to Clipboard puts between two texts. A blank line at first. |

## What leaves this Mac

Search the Web sends the selected text to your search engine. The other commands send nothing.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `text` (with `text`).
- Context keys: `selectedText` (up to 1,000 characters), `wholeSelectedText` (up to 50,000), `selectionTooLong` (more than that).
- `selection.lookUp`, `selection.searchWeb`, `selection.copy` with `{ item }`; `selection.appendToClipboard`, which takes only the selection (`id == 'selectedText'`).

<!-- Written by hand up to here. -->
