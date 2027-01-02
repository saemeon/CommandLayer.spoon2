<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Emoji

Finds an emoji by its name or by another word, such as lol or congrats, and pastes it. The words are English. With the Spoon RichChooser, 0.24 or newer, the emoji are a grid.

[Text](../plugins/README.md#text) · [Source](../../CommandLayer.spoon2/plugins/emoji.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Emoji%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to paste.

<!-- Written by hand from here on. -->

**Emoji** shows all emoji, as a grid with the Spoon [RichChooser](richchooser.md) 0.24 or newer. Type a name or what you mean, such as `lol`, `congrats` or `switzerland`. Return pastes the emoji into the app in front, and `cmd+k` has Copy Emoji. Those you used last come first.

- macOS brings the names and the words, in English. A new emoji is there once your macOS has it.
- The emoji have no other skin tones here. For those, and for other characters, open macOS's own window with "Emoji & Symbols".

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy Emoji | `emoji.copy` |
| Insert Emoji | `emoji.insert` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Emoji |  | All emoji. Return pastes one into the app in front. | `emoji` |

## More like this

[Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `emoji`.
- `emoji.insert` and `emoji.copy` with `{ emoji }`; the list **Emoji**, drawn by `grid`.

<!-- Written by hand up to here. -->
