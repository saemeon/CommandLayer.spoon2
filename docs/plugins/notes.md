<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Notes

Finds the notes of Apple's Notes app by their title and opens one. Makes a new note from what you type or from the selected text. It never reads the text of a note. macOS asks you to allow it.

[Notes and Papers](../plugins/README.md#notes-and-papers) · [Source](../../CommandLayer.spoon2/plugins/notes.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Notes%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of Notes.

<!-- Written by hand from here on. -->

- **Notes** finds a note of Apple's Notes app by its title, the one changed last first. A pick opens it. The launcher asks Notes for the titles only, never for the text of a note. A locked note stays locked, and Notes asks for its password.
- "New Note" asks for a text, makes a new note and shows it. "New Note from Selected Text" does the same with the selected text. The first line is the title.

Notes has to run for this, so macOS starts it when you open the list. macOS asks once whether Hammerspoon 2 may control it.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| New Note from Selected Text | `notes.newNoteFromText` |
| New Note… | `notes.newNote` |
| Open Note | `notes.open` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Notes |  | The notes of Apple's Notes app by their title, the one changed last first. | `notes` |

## More like this

[Obsidian](obsidian.md) · [Papers](papers.md) · [Zotero](zotero.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `note`.
- `notes.open` with `{ note }` (an item or its id), `notes.newNote` with `{ query }`, `notes.newNoteFromText` with `{ item }`; titles only, through JavaScript for Automation.

<!-- Written by hand up to here. -->
