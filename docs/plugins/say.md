<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/say.js. -->

# Read Aloud

Reads the selected text aloud with a voice of macOS.

Version 0.1.0 · changed 2027-01-02

[Text](../plugins/README.md#text) · [Source](../../CommandLayer.spoon2/plugins/say.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Read%20Aloud%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read the selected text.

## Commands

| Command | Id |
| --- | --- |
| Read Aloud | `say.text` |
| Stop Reading | `say.stop` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `say.voice` |  | The name of the voice, such as Samantha. Empty takes the one of macOS's settings. |

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Rewrite](rewrite.md) · [Secrets](secrets.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

## For keys and plugins of your own

- Context keys: `speaking`.
- `say.text` with `{ item }`, `say.stop`.
