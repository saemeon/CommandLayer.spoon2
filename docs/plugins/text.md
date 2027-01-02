<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Text

Changes the selected or copied text: upper and lower case, JSON (with jq), Base64 and web addresses. Pastes a copy without its formatting, or as Markdown (with pandoc). Counts words, and makes hashes, UUIDs and passwords.

[Text](../plugins/README.md#text) · [Source](../../CommandLayer.spoon2/plugins/text.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Text%3A%20)

## Before you start

- It can use jq: `brew install jq`.
- It can use pandoc: `brew install pandoc`.
- Allow [Control of Other Apps](../using.md#permissions) to read the selected text and to paste.

<!-- Written by hand from here on. -->

- "Format JSON", "Minify JSON" and "Change Case…" change the selected text in its place. Without a selection they take the text that you copied, and copy the result. The two for JSON need `jq`: `brew install jq`.
- "Encode or Decode…" does the same for Base64 and for text in a web address. It shows each result before you pick.
- "Copy Hash…" copies the SHA-256, SHA-512, SHA-1 or MD5 of the selected text, or of the file selected in Finder. "Paste UUID" pastes a new one.
- "Count Words" shows the words, characters and lines of the selected text, or of the text that you copied.
- "Generate Password" copies a new password of 20 characters. It is not shown. It is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. `text.passwordLength` and `text.passwordSigns` change what it is made of.
- "Paste as Plain Text" pastes what you copied without its formatting. "Paste as Markdown" keeps headings, links and lists as Markdown. It needs [pandoc](https://pandoc.org): `brew install pandoc`. After both, the clipboard holds the pasted form.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Change Case… |  | `text.changeCase` |
| Copy Hash… |  | `text.copyHash` |
| Count Words |  | `text.count` |
| Encode or Decode… | Turns a text into Base64 or a web address, or back. | `text.encode` |
| Format JSON |  | `text.formatJson` |
| Generate Password | Copies a new password, without showing it. | `text.generatePassword` |
| Minify JSON |  | `text.minifyJson` |
| Paste as Markdown | Pastes what you copied as Markdown. | `text.pasteMarkdown` |
| Paste as Plain Text | Pastes what you copied without its formatting. | `text.pastePlain` |
| Paste UUID |  | `text.pasteUuid` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `text.indent` | `2` | How many spaces each level of formatted JSON is indented. |
| `text.passwordLength` | `20` | How many characters a generated password has. |
| `text.passwordSigns` | `true` | Whether a generated password has signs (-_.!?@#%+=\*:) beside letters and digits. |

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `jqInstalled`, `pandocInstalled`.
- `text.formatJson`, `text.minifyJson` with `{ item }`, `text.changeCase`, `text.encode`, `text.copyHash` with `{ item, form }`, `text.pastePlain`, `text.pasteMarkdown`, `text.pasteUuid`, `text.count` with `{ item }`, `text.generatePassword`.

<!-- Written by hand up to here. -->
