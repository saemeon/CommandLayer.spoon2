<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Rewrite

Corrects, improves or shortens the selected text in its place, up to 2,000 characters. Undo in the app brings the old text back. No text leaves this Mac.

[Text](../plugins/README.md#text), [AI](../plugins/README.md#ai) · [Source](../../CommandLayer.spoon2/plugins/rewrite.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Rewrite%3A%20)

## Before you start

- It needs Apple's language model: It comes with macOS 27 and needs Apple Intelligence. Accept its terms once with sudo fm license.
- Allow [Control of Other Apps](../using.md#permissions) to read the selected text and to paste the result.

<!-- Written by hand from here on. -->

Select a text in any app and pick "Fix Spelling and Grammar", "Improve Writing" or "Make Shorter". The answer replaces the selection after one to six seconds. Apple's language model on this Mac writes it, and no text leaves the Mac. The language of the text stays. You can add [your own](#your-own-prompts).

- Undo in the app (`cmd+z`) brings the old text back. The new one stays on the clipboard.
- Read the result. The model overlooks mistakes, above all in German, and "Improve Writing" and "Make Shorter" can change the meaning. A text that gives orders, such as "answer only with…", can mislead it.
- A text can have 2,000 characters, as the model loses sentences of a longer one.
- Nothing changes, and the launcher says so, when the answer is empty, when a correction has lost or gained a part, and when nothing is selected. A password field counts as nothing selected.
- When you select something else before the answer is there, the answer is copied and not pasted.

It needs macOS 27 with Apple Intelligence. Accept the model's terms once with `sudo fm license`. On a Mac without it, "Rewrite Selected Text…" says what is missing, and the others are not shown.

## Your own prompts

What [Apple's language model](rewrite.md) can do with the selected text is a list. Yours replaces the shipped one, so keep the entries that you use:

```json
"rewrite.prompts": [
    { "title": "Fix Spelling and Grammar", "prompt": "Correct every mistake in spelling, grammar, verb forms, agreement, word order and punctuation. Change nothing that is correct.", "keepsLength": true },
    { "title": "More Polite", "prompt": "Make the text more polite. Keep the meaning and every fact." }
]
```

- `prompt` says what to do. That the language stays and that only the text comes back is added to it. Short prompts work best.
- `keepsLength` changes nothing when the answer has other lines than the text or is much shorter or longer.
- Each entry is a row in the launcher. A key can name one: `"command": "rewrite.text", "args": { "prompt": "More Polite" }`.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Rewrite Selected Text… | `rewrite.text` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `rewrite.prompts` | a list | What can be done with the selected text. Each is a row in the launcher. |

## What leaves this Mac

Nothing. Apple's language model on this Mac does the work.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `rewritePrompt`.
- Context keys: `rewriteModel`.
- `rewrite.text` with `{ item, prompt }`, an entry of `rewrite.prompts` by its title; pastes over the selection if it is still the same, else copies.

<!-- Written by hand up to here. -->
