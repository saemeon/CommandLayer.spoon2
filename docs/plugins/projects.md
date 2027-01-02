<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Projects

Lists the folders you work in, and opens one in the editor or with another command. They are the recent folders of VS Code, the folders that zoxide counts, and the git repositories in folders you name.

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/projects.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Projects%3A%20)

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Open Project | `projects.open` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Projects |  | The folders you work in, from VS Code's recent list and zoxide. | `projects` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `projects.folders` |  | Folders whose git repositories are always in the list, such as ~/Git, or a repository itself. |
| `projects.onlyGitRepos` | `true` | Of zoxide's folders, only those that are git repositories. |
| `projects.opensWith` | `"editor.open"` | The command that opens a project, given its path as target. |
| `projects.remoteProjects` | `true` | VS Code's recent folders on SSH hosts, opened in a remote window. |
| `projects.useEditorRecents` | `true` | VS Code's own recent folders ahead of the rest. |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `project`, `remoteProject`.
- `projects.open`.

<!-- Written by hand up to here. -->
