<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Papers

Opens the page or the arXiv PDF of a paper by its DOI or arXiv number, which you type, select or copy. Copies its BibTeX or its reference, which doi.org gets from the service that has the paper, such as Crossref or DataCite.

[Notes and Papers](../plugins/README.md#notes-and-papers) · [Source](../../CommandLayer.spoon2/plugins/papers.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Papers%3A%20)

<!-- Written by hand from here on. -->

Type or paste a DOI or an arXiv number in the first list, and the paper is a row. Return opens its page. `cmd+k` has the rest:

- "Copy BibTeX" copies its entry for LaTeX.
- "Copy Reference" copies it as a formatted reference, in the style of `zotero.style`.
- "Open PDF on arXiv", for a paper of arXiv.
- "Find in Zotero" shows it in your library. A paper that is there already also has its own row, with its title.

**Papers** with nothing typed lists the paper that you selected, else the one of the page in front, else the one you copied. So do the commands, such as "Paper: Copy BibTeX", so you can give one a key. They are also under `cmd+k` on a tab, a link and a text that names one paper, for example the selected text in `context `. In a longer text a DOI is found too, such as at the end of a reference. **Papers** also says when the paper is not in your Zotero library.

| What is read | Example |
| --- | --- |
| A DOI | `10.1257/aer.20181169`, `doi:10.1257/aer.20181169`, `https://doi.org/10.1257/aer.20181169` |
| An arXiv number | `2301.01234`, `arXiv:2301.01234v2`, `math/0301234`, `https://arxiv.org/abs/2301.01234` |
| The address of a publisher with the DOI in it, in **Papers** and under `cmd+k` | `https://www.aeaweb.org/articles?id=10.1257/aer.20181169` |

- Many publishers have no DOI in their addresses, such as ScienceDirect, JSTOR and Nature. Select or copy the DOI on the page.
- The first list takes only what is clearly a paper. `10.5000/2` is a sum there, and a number such as `1012.5000` is a number. In **Papers**, or with `doi:` or `arxiv:` before it, each is read as a paper.
- To add a paper to Zotero, open its page and save it with the Zotero Connector of your browser.

**What is sent.** Nothing while you type, except the question to Zotero on this Mac. "Copy BibTeX" and "Copy Reference" send the DOI to doi.org, which passes the request on to the service where the DOI is registered: Crossref for most journals, DataCite for arXiv. As with every website, they see your IP address. The request has no name, no email address and no account. Opening a page or a PDF is a visit in your browser.

**What comes back.** The entry and the reference are as the publisher registered them, so check names, capitals and the key. The entry is always that of the newest version of an arXiv paper. DataCite uses APA for a style that it does not know, and does not say so. You are told when a DOI is not known, when there is no BibTeX for it and when there is no connection.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy BibTeX | `papers.copyBibtex` |
| Copy Reference | `papers.copyReference` |
| Find in Zotero | `papers.findInZotero` |
| Open Page | `papers.openPage` |
| Open PDF on arXiv | `papers.openPdf` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Papers |  | The paper behind a DOI or an arXiv number. With nothing typed, the one that is selected, in the page in front or copied. | `papers` |

## What leaves this Mac

The DOI or arXiv number goes to doi.org or arXiv, and doi.org asks the service that has the paper.

## More like this

[Notes](notes.md) · [Obsidian](obsidian.md) · [Zotero](zotero.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `paper` (with `doi`, `label`, `url`, and `arxiv`, `pdf` for one of arXiv).
- Context keys: `currentPaper`; item keys `isPaper`, `isArxivPaper`.
- `papers.openPage`, `papers.openPdf`, `papers.copyBibtex`, `papers.copyReference`, `papers.findInZotero` with `{ item }` (a `paper`, `text`, `url` or `tab`, or a text); the sources `papers.typed` in the root and `papers.list` in the **Papers** picker. `lib/papers.js` reads the identifiers: `readPaper` is strict, for the root, and `papersIn` finds them in any text.

<!-- Written by hand up to here. -->
