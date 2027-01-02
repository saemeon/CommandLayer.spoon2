<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/files.js. -->

# Files

Finds files and folders by name with Spotlight, and lists recent files and downloads. Opens, copies, moves, renames or compresses one. Makes new folders and files, also from templates.

Version 0.1.1 · changed 2027-01-02

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/files.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Files%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of Finder, for the files selected there.

## How to use it

`cmd+p` finds files by name. `notes.md:12` opens the file in your editor at line 12. A path that starts with `/` or `~/` shows what is in that folder, in the first list too.

**Folders** finds folders only, by name or by a path. The folder with that very name comes first, and one near your home folder before one deep down.

"Show Newest in Folder" lists what is in a folder by date: what was changed last comes first. It takes the folder in front in Finder, and it is under `cmd+k` on any folder. To see every typed path in this order, set `"files.folderOrder": "date"`.

These work on the files selected in Finder, and with `cmd+k` on any file:
- "Quick Look" shows a file without opening it.
- "Rename…" takes the new name. A name without an ending keeps the old ending. It never replaces another file.
- "Compress" makes a zip file beside the files. Several files become `Archive.zip`.

## New files and folders

**New** lists all that makes something new: a file, a folder, a note, a task, a reminder, a browser tab, and what your other plugins have. `new folder` finds one from the first list too.

- "New Folder…" makes a folder where Finder's front window is, or in a folder that you pick, and shows it.
- "New File…" makes an empty file there and opens it. The ending that you type decides its kind: `notes.txt`, `page.html`. A file without an ending opens as text. An empty file is no Word or Pages document: use a template for those.
- "New File from Template…" copies a file that you prepared, such as a letter. Each template is also a row of **New**. If you type no ending, the file gets that of the template.

None of them replaces a file that is there.

For your first template, run "Open Templates Folder" and put a file into the folder that opens. Any kind of file works. In a text, [placeholders](../configuration.md#placeholders) such as `${date}` and `${input:Name of the client}` are filled in. A Word document is copied as it is.

The settings `files.templatesFolder` and `files.afterNew` change [where the templates are and what happens with a new file](#settings-for-new-files).

## Downloads

**Downloads** lists what came into your Downloads folder, the latest first, 25 at most (`files.recentLimit`). "Open Latest Download" opens the first of them. With `cmd+k` on any file, Copy puts the file itself on the clipboard, and Move to… moves it into a folder that you name.

## Settings for new files

"New File from Template…" copies a file from `templates/` in [the launcher's folder](../configuration.md#files). Each file there is a template, and so is a document that macOS keeps as a folder.

```json
"files.templatesFolder": "~/Documents/Templates",
"files.afterNew": "edit"
```

- `files.afterNew` says what happens with a new file, also an empty one: `open` (default) opens it in its default app, `edit` in your code editor, and `reveal` shows it in Finder.
- In a text, the [placeholders](../configuration.md#placeholders) are filled in. One that the launcher does not know stays, such as `${HOME}` in a script. One that it knows is always filled in, such as `${url}`. If it has no value, such as `${selectedText}` with nothing selected, you read so and no file is made.
- A key can make a file from one template: `"command": "files.newFileFromTemplate", "args": { "template": "Letter.docx" }`. It asks for the rest.

## When macOS guards a folder

macOS guards some folders, such as Downloads, Documents and Desktop, and gives each app its own permission. Without it, a list says that macOS does not let Hammerspoon read the folder. Pick that row to open **Files & Folders** in System Settings. Switch the folder on under Hammerspoon 2, then quit Hammerspoon 2 and open it again.

## Commands

| Command | Id |
| --- | --- |
| Compress | `files.compress` |
| Copy | `files.copy` |
| Copy Path | `files.copyPath` |
| Move to… | `files.moveTo` |
| New File from Template… | `files.newFileFromTemplate` |
| New File… | `files.newFile` |
| New Folder… | `files.newFolder` |
| Open | `files.open` |
| Open in Editor | `files.openInEditor` |
| Open in Terminal | `files.openInTerminal` |
| Open Latest Download | `files.openLatestDownload` |
| Open Templates Folder | `files.openTemplates` |
| Quick Look | `files.quickLook` |
| Rename… | `files.rename` |
| Reveal in Finder | `files.revealInFinder` |
| Show Newest in Folder | `files.showNewest` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Downloads |  | What came into your Downloads folder, the latest first. | `files.downloads` |
| Files |  | Files you used lately, and any file by its name once you type. | `files` |
| Folders |  | Any folder by its name, and no files. | `files.folders` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `files.afterNew` | `"open"` | What happens with a new file. |
| `files.downloadsFolder` | `"~/Downloads"` | The folder of your downloads. Spotlight must know it. |
| `files.folderOrder` | `"name"` | The order of what is in a folder, when you type its path. |
| `files.recentDays` | `7` | How many days back a file counts as recently used. |
| `files.recentLimit` | `25` | How many recent files and downloads are listed before you type. |
| `files.searchLimit` | `200` | At most this many files found by typing. |
| `files.searchRoot` | `"~"` | The folder file search looks in. |
| `files.templatesFolder` |  | The folder of your templates for new files. Empty for templates in the launcher's own folder. |

## Changelog

- 0.1.1 (2027-01-02): A folder that macOS does not let Hammerspoon read says so and opens the setting. It looked empty before.

## More like this

[Collection](collection.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

## For keys and plugins of your own

- Kinds of rows: `file`, `folder` (with `path`; `paths` when several), `template`.
- Context keys: `finderSelection`, `finderFolder` (Finder's front window), `openDocument` (the file in the window in front, not in Finder), `currentFile` (the first of `finderSelection` and `openDocument`, for a command that leaves the file as it is).
- `files.open`, `files.quickLook`, `files.rename` with `{ target, name }`, `files.compress`, `files.newFolder` and `files.newFile` with `{ folder, name }`, `files.newFileFromTemplate` with `{ template, folder, name }` (an item or the name of a file in the folder of templates), `files.openTemplates`, `files.showNewest` with `{ folder }` (opens the list `files.newest`), `files.revealInFinder`, `files.copy`, `files.copyPath`, `files.moveTo` with `{ target, folder }`, `files.openLatestDownload`.
