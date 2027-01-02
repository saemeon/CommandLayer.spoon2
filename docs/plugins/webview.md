<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/webview.js. -->

# Web View

The small window in which the launcher shows a web page, a file or a result. Its size is a setting.

Version 0.1.0 · changed 2027-01-02

[Web](../plugins/README.md#web), [The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/webview.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Web%20View%3A%20)

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `webview.height` | `70` | The window's height, as a percentage of the screen. |
| `webview.width` | `60` | The window's width, as a percentage of the screen. |

## More like this

[Browser](browser.md) · [IMDb](imdb.md) · [Quicklinks](quicklinks.md) · [Site Commands](sites.md) · [yt-dlp](ytdlp.md)

## For keys and plugins of your own

- `webview.open` with `{ target, html, file, title, width, height }`: one window, closed with escape.
