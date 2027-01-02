<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/zotero.js. -->

# Zotero

Finds items in your Zotero library by title, author, year or citation key. Shows one in Zotero, opens its PDF, and copies its citation key, DOI or reference. Zotero has to run and to allow other programs: Settings > Advanced.

Version 0.1.0 · changed 2027-01-02

[Notes and Papers](../plugins/README.md#notes-and-papers) · [Source](../../CommandLayer.spoon2/plugins/zotero.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Zotero%3A%20)

## Before you start

- It needs Zotero: `brew install --cask zotero`.

## How to use it

**Zotero Library** shows the latest items of your library. Type a title, an author, a year or a citation key to search all of it. Return shows the item in Zotero. `cmd+k` opens its PDF, or copies its citation key, DOI, link or reference. `zotero.style` sets the style of the reference, `apa` at first.

Zotero has to run, and has to allow it: Settings, Advanced, "Allow other applications on this computer to communicate with Zotero". The launcher only reads your library. Group libraries are not searched.

## Commands

| Command | Id |
| --- | --- |
| Copy Citation Key | `zotero.copyCitationKey` |
| Copy DOI | `zotero.copyDoi` |
| Copy Link | `zotero.copyLink` |
| Copy Reference | `zotero.copyReference` |
| Open PDF | `zotero.openPdf` |
| Show in Zotero | `zotero.showItem` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Zotero Library |  | The items of your Zotero library, the latest first, found by title, author, year or citation key. | `zotero` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `zotero.limit` | `50` | At most this many items in the list. |
| `zotero.style` | `"apa"` | The style of a copied reference, by its id in Zotero's style repository, such as apa or chicago-author-date. Zotero must have it. Papers uses it too. |

## More like this

[Notes](notes.md) · [Obsidian](obsidian.md) · [Papers](papers.md)

## For keys and plugins of your own

- Kinds of rows: `zoteroItem` (with `itemType`, `citationKey`, `doi`, `link`, `pdf`).
- `zotero.showItem`, `zotero.openPdf`, `zotero.copyCitationKey`, `zotero.copyReference`, `zotero.copyDoi`, `zotero.copyLink` with `{ item }`; on a row only. `zotero.showPaper` with `{ paper }` shows a paper of `lib/papers.js`. The sources `zotero.typedPaper` (in the root) and `zotero.paper` (in the picker `papers`) give the item of a DOI or an arXiv number.
