<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Text Search

Pick Search In… and a folder, and search the text of its files as you type, from three letters on. A line you pick opens in the editor. Hidden files and those that .gitignore names are left out.

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/grep.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Text%20Search%3A%20)

## Before you start

- It needs ripgrep: `brew install ripgrep`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Search In… | `grep.searchIn` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `grep.maxColumns` | `200` | A longer line found is cut to this many characters. |
| `grep.maxPerFile` | `5` | At most this many lines found in one file. |
| `grep.maxResults` | `200` | At most this many lines found, in all. |
| `grep.roots` |  | Folders Search In… offers first; ~ is your home folder. |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Video](video.md) · [zoxide](zoxide.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `textMatch` (with `path`, `line`).
- `grep.searchIn` with `{ place, match }`; folders from `grep.roots`.

<!-- Written by hand up to here. -->
