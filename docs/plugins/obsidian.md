<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/obsidian.js. -->

# Obsidian

Finds the notes of your Obsidian vaults by name and opens one, the one changed last first. Makes a new note, opens the daily note and adds a text to it. For the daily note, Obsidian's core plugin Daily notes has to be on.

Version 0.1.0 · changed 2027-01-02

[Notes and Papers](../plugins/README.md#notes-and-papers) · [Source](../../CommandLayer.spoon2/plugins/obsidian.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Obsidian%3A%20)

## Before you start

- It needs Obsidian: `brew install --cask obsidian`.

## How to use it

**Obsidian Notes** finds the notes of all your vaults by name, the one changed last first. Return opens the note in Obsidian. `cmd+k` has the actions of a file too, such as Reveal in Finder. A note that you find in another list has "Open in Obsidian" there.

- "New Note" and a name makes a note in the folder that Obsidian has for new notes.
- "Open Daily Note" opens the note of today, or makes it.
- "Append to Daily Note" asks for a text, adds it to the end of the daily note, and shows the note.

These three use the vault that you opened last. `obsidian.vault` names another one. For the daily note, Obsidian's core plugin Daily notes has to be on.

## Commands

| Command | Id |
| --- | --- |
| Append to Daily Note… | `obsidian.appendToDailyNote` |
| New Note… | `obsidian.newNote` |
| Open Daily Note | `obsidian.openDailyNote` |
| Open in Obsidian | `obsidian.open` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Obsidian Notes |  | The notes of your Obsidian vaults, the one changed last first. | `obsidian` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `obsidian.vault` |  | The name of the vault for new notes and the daily note. Empty takes the one that you opened last. |

## More like this

[Notes](notes.md) · [Papers](papers.md) · [Zotero](zotero.md)

## For keys and plugins of your own

- Kinds of rows: `file` (a note, with `path`).
- Context keys: item key `obsidianNote`.
- `obsidian.open` with `{ note }`, `obsidian.newNote` and `obsidian.appendToDailyNote` with `{ query }`, `obsidian.openDailyNote`.
