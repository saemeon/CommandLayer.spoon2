<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/ytdlp.js. -->

# yt-dlp

Downloads the video of the page in front, or only its sound. yt-dlp does it in the terminal and knows thousands of sites. Your own yt-dlp settings apply too.

Version 0.1.0 · changed 2027-01-02

[Web](../plugins/README.md#web) · [Source](../../CommandLayer.spoon2/plugins/ytdlp.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=yt-dlp%3A%20)

## Before you start

- It needs yt-dlp and ffmpeg: `brew install yt-dlp ffmpeg`.

## Commands

| Command | Id |
| --- | --- |
| Download Audio of Video | `ytdlp.downloadAudio` |
| Download Video | `ytdlp.downloadVideo` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `ytdlp.audioFormat` | `"m4a"` | The format of a sound. |
| `ytdlp.folder` | `"~/Downloads"` | The folder for videos and sounds. |

## What leaves this Mac

yt-dlp asks the website of the video.

## More like this

[Browser](browser.md) · [IMDb](imdb.md) · [Quicklinks](quicklinks.md) · [Site Commands](sites.md) · [Web View](webview.md)

## For keys and plugins of your own

- Context keys: `ytdlpInstalled`.
- `ytdlp.downloadVideo` and `ytdlp.downloadAudio` with `{ page }`, in the terminal.
