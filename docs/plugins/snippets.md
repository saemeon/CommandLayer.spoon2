<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Snippets

Pastes texts that you keep in the settings, with the date, the copied text or your answers filled in, and the texts of the Spoon Snippets.

[Text](../plugins/README.md#text), [Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/snippets.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Snippets%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to paste.

<!-- Written by hand from here on. -->

Texts that you write often. Pick one in the launcher and it is pasted into the app in front.

```json
"snippets.snippets": [
    { "title": "Signature", "body": ["Kind regards", "Ada"] },
    { "title": "Meeting Notes", "body": "# ${input:Topic}\n${date:D MMMM YYYY}\n\n" },
    { "title": "Quote", "body": "> ${clipboard:/trim}" }
]
```

- `body` is a text, or a list of its lines. Its [placeholders](../configuration.md#placeholders) are filled in first. When one has no value, or you leave a question, nothing is pasted.
- The text goes through the clipboard and stays there.
- "Insert Snippet…" shows only the snippets. A key pastes one with `"command": "snippets.insert", "args": { "snippet": "Signature" }`.
- A snippet does not appear by itself while you type. The Spoon [Snippets](https://github.com/treyg/hs2-spoons) does that. While it is loaded, the launcher shows the snippets that you gave it beside your own. It pastes them as they are, without placeholders. The Spoon's own `!date`, `!time` and `!ts` are not shown.
- If [Raycast](https://www.raycast.com) keeps your snippets, the row "Raycast: Search Snippets" of the plugin Raycast opens its search.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Insert Snippet… | `snippets.insert` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `snippets.snippets` |  | Your own texts. `${date}`, `${clipboard}`, `${selectedText}` and other context keys are filled in; `${input:Name}` asks you for a text and `${pick:one,two}` for a choice. |

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `snippet` (without its text).
- Context keys: `hasSnippets`.
- `snippets.insert` with `{ snippet }`, one of `snippets.snippets` by its title, or of the Spoon Snippets by its trigger.

<!-- Written by hand up to here. -->
