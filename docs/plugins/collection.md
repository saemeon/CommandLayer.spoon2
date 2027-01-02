<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Collection

Collects files and folders from different places, and runs one action on all of them, such as Compress, Move to… or Send by Email. The files stay where they are. The collection is empty again when Hammerspoon reloads.

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/collection.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Collection%3A%20)

<!-- Written by hand from here on. -->

"Add to Collection" is under `cmd+k` on any file or folder, and the list stays open for the next one. In Finder it takes what is selected. **Collection** shows what you collected, from as many folders as you like.

- Pick "All 3 Items" and then an action, such as Copy, Compress, Move to…, Send by Email or Make Smaller. It runs on all of them, as on a selection of several files in Finder. An action that is for one file, such as Open in Terminal, takes the first. Compress takes files of one folder only.
- "Remove from Collection" takes one out, and "Clear Collection" all. The files stay where they are.
- A file that was moved or deleted leaves the collection. So after Move to… it is empty.
- The collection is in memory only. It stays when your settings change, and is gone when Hammerspoon reloads.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Add to Collection | `collection.add` |
| Clear Collection | `collection.clear` |
| Remove from Collection | `collection.remove` |
| Show Collection | `collection.show` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Collection |  | The files you collected, and an entry to run one action on all of them. | `collection` |

## More like this

[Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: item key `inCollection`.
- `collection.add` and `collection.remove` with `{ target }` (an item or a path), `collection.show`, `collection.clear`; the first row of its list is a `file` or `folder` item with every path in `paths`, as `finderSelection` has for several.

<!-- Written by hand up to here. -->
