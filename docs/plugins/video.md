<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Video

Makes a GIF of a video, or makes a video smaller. Select videos in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.

[Files and Folders](../plugins/README.md#files-and-folders) · [Source](../../CommandLayer.spoon2/plugins/video.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Video%3A%20)

## Before you start

- It needs ffmpeg: `brew install ffmpeg`.

<!-- Written by hand from here on. -->

"Download Video" saves the video of the page in front, and "Download Audio of Video" only its sound. They are also under `cmd+k` on a tab or an address. [yt-dlp](https://github.com/yt-dlp/yt-dlp) does it in your [terminal](terminal.md), where you see its progress, and `ctrl+c` stops it. It needs ffmpeg too: `brew install yt-dlp ffmpeg`.

- The file goes to `ytdlp.folder`, your Downloads at first. A sound is an M4A, or what `ytdlp.audioFormat` says.
- Of a playlist, it takes only the video on the page.
- Many sites change often. When a download stops working, run `brew upgrade yt-dlp`.
- Download only what you may.

## Change a video

"Make GIF…" and "Make Smaller…" work on the videos selected in Finder, and with `cmd+k` on a video. They need [ffmpeg](https://ffmpeg.org): `brew install ffmpeg`. The result is a new file beside the original. No file is ever replaced.

- "Make GIF…" makes `clip.gif`. The size is that of the longer side in pixels. Pick one, or type a number. A smaller video is not made larger. A GIF has no sound and is large for its length, so it suits clips of some seconds.
- "Make Smaller…" makes `clip small.mp4` and says both sizes. It plays in every browser and on phones and televisions. 1080p, 720p and 480p limit the shorter side, and Same Size keeps the picture as large as it is. When the file does not get smaller, it says so and makes none.
- A long video takes minutes. An alert says that the work started, and another that it is done or failed. You can use the launcher meanwhile. To stop it, end `ffmpeg` in the list **Processes**.

[Settings](video.md) change the sizes and the frame rate of a GIF.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Make GIF… | `video.makeGif` |
| Make Smaller… | `video.makeSmaller` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `video.gifFrameRate` | `12` | How many pictures a second a GIF has. More is smoother and makes a larger file. |
| `video.gifSizes` | `[480,320,640,800]` | The sizes that Make GIF offers, in pixels of the longer side. You can type any other. |

## More like this

[Collection](collection.md) · [Files](files.md) · [Images](sips.md) · [New](new.md) · [Open and Save Dialogs](filedialog.md) · [PDF](pdf.md) · [Projects](projects.md) · [Text Search](grep.md) · [zoxide](zoxide.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Context keys: `isVideo` of a row, `ffmpegInstalled`.
- `video.makeGif` with `{ video, size }` (pixels), `video.makeSmaller` with `{ video, size }` (`Same Size`, `1080p`, `720p` or `480p`).

<!-- Written by hand up to here. -->
