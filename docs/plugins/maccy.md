<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Maccy

Lists what you copied before, and pastes it again. The app Maccy keeps the copies, and the launcher only reads them: macOS asks whether Hammerspoon may read Maccy's data. Opens Maccy's own window too.

[Text](../plugins/README.md#text) · [Source](../../CommandLayer.spoon2/plugins/maccy.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Maccy%3A%20)

## Before you start

- It needs Maccy: `brew install --cask maccy`.
- Allow [Control of Other Apps](../using.md#permissions) to paste.
- Allow [Data from Other Apps](../using.md#permissions) to read what Maccy keeps.

<!-- Written by hand from here on. -->

**Clipboard** lists what the app [Maccy](https://maccy.app) keeps of your clipboard: texts, links, files and pictures, the latest first. Pinned copies say so. Type words of a text to find it. The words of a picture are found too, if Maccy recognised them.

- Return pastes the copy into the app in front, a text with its formatting. The copy is then on the clipboard.
- `cmd+k` has Copy, and what fits a link, a file or a text, such as Open in Browser or Translate. A text of more than 10,000 characters has only Paste and Copy.
- "Clipboard History" opens Maccy's own window, where you pin and delete copies.

It lists the 200 latest copies and all pinned ones. `maccy.limit` changes the number. The first 2,000 characters of a text are searched.

**What is private.** Maccy does the keeping, and the launcher only reads. It writes nothing to Maccy's history and remembers nothing of it: not what you picked, not what you typed to find it. Only if you close it without a pick, your text is there again for 90 seconds, as in every list. What Maccy is told to ignore is not in its history, so it is not in this list either. Maccy leaves out what password managers mark as private. A password that you copied from elsewhere is in both, until you delete it in Maccy.

The copies are not in the first list. `maccy.showInFirstList` puts the ones that match there, once you typed three letters. An old password can then appear while you look for something else.

**The permission.** Maccy's history is in a folder that macOS protects. When you open the list for the first time, macOS asks whether Hammerspoon 2 may access data from other apps. Without your yes the list says that it may not read the history. macOS can ask again after Hammerspoon 2 was quit. Full Disk Access also allows it, but gives Hammerspoon far more than this list needs.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Clipboard History | `maccy.open` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Clipboard |  | What you copied before, from the app Maccy, the latest first. | `maccy.history` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `maccy.limit` | `200` | How many of the latest copies are listed. Pinned ones are always there. |
| `maccy.showInFirstList` | `false` | Whether copies that match are in the first list too, once you typed 3 letters. An old password can then appear while you look for something else. |

## What leaves this Mac

Nothing.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `maccyCopy`; its `text`, `url`, `file` and `folder` rows have the copy's number in `maccyCopy`.
- Context keys: `maccyInstalled`.
- `maccy.open`; the **Clipboard** picker, read from Maccy's database. Its sources are searches, so `cl.getRows` and questions do not reach them, and its rows leave nothing behind (see Row).

<!-- Written by hand up to here. -->
