<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Quicklinks

Searches websites such as Google Scholar and GitHub for the text you type, and opens links that you name in the settings.

[Web](../plugins/README.md#web), [Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/quicklinks.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Quicklinks%3A%20)

<!-- Written by hand from here on. -->

## Your own links

```json
"quicklinks.links": [
    { "title": "Hammerspoon Documentation", "url": "https://www.hammerspoon.org/docs/" },
    { "title": "Search GitHub", "url": "https://github.com/search?q=${query}", "prefix": "gh " },
    { "title": "Look Up in Scholar", "url": "https://scholar.google.com/scholar?q=${selectedText}" }
]
```

These web searches are there at first:

- Search Google Scholar
- Search GitHub
- Search GitHub Repositories
- Search npm
- Search MDN
- Search Stack Overflow

They have no prefix. Pick one and type the text, or type the text first: when it finds nothing, they are offered for it.

A list of your own in `settings.json` takes their place, so copy those that you want to keep. In the settings window they are rows: change one, take it out, or add your own beside them. `[]` leaves no link.

`${query}` is what you type. With the example above, `gh hammerspoon` searches at once. The other [placeholders](../configuration.md#placeholders) work too.

Two more fields say how a link opens:

```json
"quicklinks.links": [
    { "title": "Mail", "url": "https://mail.example.com", "revealIfOpen": true },
    { "title": "Shared Calendar", "url": "https://calendar.example.com", "application": "org.mozilla.firefox" }
]
```

- `revealIfOpen` goes to the tab that shows the page, when there is one. It looks in Safari and in the Chromium browsers that run. The address has to be the same. A `/` at the end does not count, and a part after `#` counts only when your link has one. A page that sends you on to another address is not found.
- `application` is the bundle id of the app that opens the link, in place of your browser. `osascript -e 'id of app "Firefox"'` prints the one of Firefox. With both fields, only the tabs of that app are looked at.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy URL | `quicklinks.copyUrl` |
| Open Link with Text | `quicklinks.openWithText` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `quicklinks.links` | a list | Your own links, in place of the web searches that are here at first. A `${query}` in the url takes typed text; typing the prefix and the text fills it at once. A context key, such as `${selectedText}` or `${clipboard}`, is filled from what is in front, and `${date}` with the date. `${query:/downcase}` and the like change a value. |

## What leaves this Mac

The text that you type goes to the website of the link.

## More like this

[Browser](browser.md) · [IMDb](imdb.md) · [Site Commands](sites.md) · [Web View](webview.md) · [yt-dlp](ytdlp.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `quicklink` (with `url`).
- Context keys: `hasTextQuicklinks`.
- `quicklinks.open` with `{ url, query, application, revealIfOpen }`, `quicklinks.openWithText` with `{ link, query }`, `quicklinks.copyUrl`.

<!-- Written by hand up to here. -->
