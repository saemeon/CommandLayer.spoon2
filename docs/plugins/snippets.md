<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/snippets.js. -->

# Snippets

Pastes or copies texts that you write often, with the date, the copied text or your answers filled in. They are files in the form of VS Code's snippets, and VS Code's own can be there too. Also shows the texts of the Spoon Snippets.

Version 0.2.0 · changed 2027-01-02

[Text](../plugins/README.md#text), [Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/snippets.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Snippets%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to paste, and to read the word before the cursor.

## How to use it

Texts that you write often. They are files in the folder `snippets/` beside `settings.json`, in the form of [VS Code's snippets](https://code.visualstudio.com/docs/editing/userdefinedsnippets): `*.code-snippets`, or `python.json` for one language. "Configure Snippets" makes the first file, or opens one.

```jsonc
{
  "Reply": {
    "prefix": "reply",
    "body": ["Dear ${1:name},", "", "$0", "", "Kind regards", "Ada"],
    "description": "An answer to a mail"
  },
  "Quote": { "prefix": "quote", "body": "> ${CLIPBOARD}" },
  "Name and Path": { "body": "${TM_FILENAME}: ${TM_FILEPATH}" }
}
```

| Command | What it does |
|---|---|
| Insert Snippet… | Pastes it into the app in front. Each snippet is also in the first list |
| Copy Snippet… | Copies it |
| Expand Prefix | For a [key](../configuration.md#keys) of your own. Type `reply`, press the key, and the snippet is in its place. Or select a text that is a prefix |
| Insert Snippet for File…, Copy Snippet for File… | On a file's row: a snippet with the name or path of a file in it |

- **Gaps.** The launcher asks for `$1`, `${2:name}` and `${3|a,b|}` first, all in one window, and then pastes. In VS Code you go from gap to gap with tab; that is not possible in another app. `$0` is where the cursor goes, up to 500 signs back.
- **Variables.** Those of VS Code, such as `${CLIPBOARD}`, `${TM_SELECTED_TEXT}`, `${CURRENT_YEAR}` and `${UUID}`. An empty one takes its default: `${CLIPBOARD:nothing}`. Changes such as `${1/(.*)/${1:/upcase}/}` work as in VS Code.
- **Added here:** every context key, such as `${pageTitle}`, and [dates](../configuration.md#placeholders) such as `${date+7d:D MMMM}`.
- `include` and `exclude` say for which files a snippet with a file's name is, for example `["*.md"]`.
- **What differs.** `TM_LINE_NUMBER`, `WORKSPACE_NAME` and others that only an editor knows need a default, or the snippet is left out. `scope` does not limit a snippet; its row names the language. `isFileTemplate` has no effect: see [new files](files.md#new-files-and-folders). "Show Problems" names these.
- `"snippets.includeVSCode": true` adds the snippets that you have in VS Code. They are only read.
- A key pastes one with `"command": "snippets.insert", "args": { "snippet": "Reply" }`.
- The text goes through the clipboard and stays there.
- Expand Prefix needs an app that tells macOS what is selected. It does not work in a terminal.
- Nothing watches what you type. The Spoon [Snippets](https://github.com/treyg/hs2-spoons) does that. While it is loaded, the launcher shows its snippets beside your own and pastes them as they are. The Spoon's own `!date`, `!time` and `!ts` are not shown.
- If [Raycast](https://www.raycast.com) keeps your snippets, the row "Raycast: Search Snippets" of the plugin Raycast opens its search.
- The settings window shows your snippets on the page of this plugin, where you can change one or add one. Those of VS Code are only shown.

## Commands

| Command | Id |
| --- | --- |
| Configure Snippets | `snippets.configure` |
| Copy Snippet for File… | `snippets.copyForFile` |
| Copy Snippet… | `snippets.copy` |
| Expand Prefix | `snippets.expandPrefix` |
| Insert Snippet for File… | `snippets.insertForFile` |
| Insert Snippet… | `snippets.insert` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `snippets.includeVSCode` | `false` | Shows the snippets that you have in VS Code too. They are read there and never changed. |

## Changelog

- 0.2.0 (2027-01-02): Snippets are files in the form of VS Code's, with its gaps and variables. A command copies one, and a key expands a prefix. The setting `snippets.snippets` has ended.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Secrets](secrets.md) · [Selected Text](selection.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

## For keys and plugins of your own

- Kinds of rows: `snippet` (without its text).
- Context keys: `hasSnippets`, `hasFileSnippets`.
- `snippets.insert` and `snippets.copy` with `{ snippet }` (an item or its name), `snippets.insertForFile` and `snippets.copyForFile` with `{ file, snippet }`, `snippets.expandPrefix`, `snippets.configure`. A second snippet with one name is `name (file)`.
