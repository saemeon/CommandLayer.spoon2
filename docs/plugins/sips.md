<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/sips.js. -->

# Images

Resizes, converts and rotates images with macOS's sips. Select them in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.

Version 0.1.0 · changed 2027-01-02

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/sips.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Images%3A%20)

"Resize Image…", "Convert Image…" and "Rotate Image…" change the pictures selected in Finder. They are also under `cmd+k` on a picture. The result is a new file beside the original, such as `photo 1280px.jpg`. No file is ever replaced.

- The size is that of the longer side in pixels. Pick one, or type a number. A smaller picture is made larger.
- A picture becomes PNG, JPEG, HEIC or TIFF. macOS can read WebP but not write it, so convert such a picture before you resize or rotate it.
- One key can make a picture smaller and send the new one: see [Keys](../configuration.md#keys).

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Convert Image… |  | `sips.convert` |
| Resize Image… | Makes a new file with the longer side you choose. | `sips.resize` |
| Rotate Image… |  | `sips.rotate` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `sips.sizes` | `[640,1280,1920,2560]` | The sizes that Resize Image offers, in pixels of the longer side. You can type any other. |

## More like this

[Collection](collection.md) · [Files](files.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [Video](video.md) · [zoxide](zoxide.md)

## For keys and plugins of your own

- Context keys: `isPicture` of a row.
- `sips.resize` with `{ picture, size }`, `sips.convert` with `{ picture, format }`, `sips.rotate` with `{ picture, degrees }`.
