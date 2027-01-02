<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Translate

Translates the selected text, or what you type with a language after it, such as “good morning in german”, and copies the result. Download the languages in System Settings first. No text leaves this Mac.

[Text](../plugins/README.md#text), [AI](../plugins/README.md#ai) · [Source](../../CommandLayer.spoon2/plugins/translate.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Translate%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read the selected text.

<!-- Written by hand from here on. -->

- Type a text and its language, such as `good morning in german` or `guten Morgen auf Englisch`. When you stop typing, the translation is a row. Pick it to copy it. The name of the language has to be the last word. A text that starts with a number is left to [units and dates](units.md).
- "Translate" translates the selected text into the first of your languages, `translate.languages`, and a text in that language into the next. "Translate Into…" asks which of these languages it is. The result is shown and copied; the selected text stays.

macOS translates on this Mac. Download the languages first: System Settings, General, Language & Region, Translation Languages.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy Translation | `translate.copy` |
| Translate | `translate.text` |
| Translate Into… | `translate.into` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `translate.languages` | `["en","de"]` | Your languages, as codes such as en or de. A text is translated into the first one, and a text in that language into the next. |

## What leaves this Mac

Nothing. macOS translates on this Mac.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `translate.text` with `{ item }`, `translate.into` with `{ item, language }`; the source `translate.answer` in the root, a `text` with the id `translation`. It waits for a pause in the typing itself, as a `delay` would hold up every other text.

<!-- Written by hand up to here. -->
