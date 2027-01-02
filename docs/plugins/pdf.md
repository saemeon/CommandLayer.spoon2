<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# PDF

Splits a PDF into its pages, takes its text out or makes it smaller. Select PDFs in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.

[Files and Folders](../plugins/README.md#files-and-folders), [Notes and Papers](../plugins/README.md#notes-and-papers) · [Source](../../CommandLayer.spoon2/plugins/pdf.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=PDF%3A%20)

## Before you start

- It can use qpdf: `brew install qpdf`.
- It can use pdftotext: `brew install poppler`.

<!-- Written by hand from here on. -->

These work on the PDFs selected in Finder, and with `cmd+k` on a PDF. The result is new and beside the original, which stays as it is. No file is ever replaced.

- "Split into Pages" makes a folder, such as `report pages`, with a PDF for each page.
- "Extract Text" makes a text file, `report.txt`. A scan is only a picture and has no text, and then no file is made.
- "Make Smaller" makes `report small.pdf` and says both sizes.

What to expect of Make Smaller:
- It helps most with scans and photos in a high resolution. In tests, an A4-size scan page with 300 dots per inch became a quarter of its size, and one with 600 a twentieth. macOS's filter Reduce File Size draws the pictures anew with 144 dots per inch. That is good on a screen and soft on paper, so keep the original for printing.
- A PDF of text gets a little smaller, about a tenth, and looks the same. Only qpdf packs it anew.
- Pictures with a low resolution do not get smaller. When nothing helps, it says so and makes no file.
- A protected PDF keeps its protection, so its pictures stay as they are. One that needs a password to open cannot be read.

Split and Make Smaller need [qpdf](https://qpdf.readthedocs.io): `brew install qpdf`. Extract Text needs pdftotext: `brew install poppler`.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Extract Text | `pdf.extractText` |
| Make Smaller | `pdf.makeSmaller` |
| Split into Pages | `pdf.splitPages` |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: item key `isPdf`, `qpdfInstalled`, `pdftotextInstalled`.
- `pdf.splitPages`, `pdf.extractText`, `pdf.makeSmaller` with `{ pdf }` (an item or a path).

<!-- Written by hand up to here. -->
