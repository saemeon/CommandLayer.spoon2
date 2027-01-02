<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# zoxide

Lists the folders you visit most, as the command line tool zoxide counts them, and opens one. Folders you pick here count too.

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/zoxide.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=zoxide%3A%20)

## Before you start

- It needs zoxide: `brew install zoxide`.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| zoxide |  | The folders you visit, the most visited first. | `zoxide` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `zoxide.learn` | `true` | Tell zoxide when you pick a folder or a project here, so that it counts as a visit. |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `folder`.
- `zoxide.open` with `{ folder }` (an item or a path), which counts the visit; both this and `projects` read through `lib/zoxide.js`.

<!-- Written by hand up to here. -->
