<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Browser

Finds open tabs, bookmarks and history, opens web addresses you type and searches the web. Tabs: Safari and Chromium browsers, such as Chrome, Edge and Arc. Bookmarks and history: Chromium browsers only, and Hammerspoon needs Full Disk Access.

[Web](../plugins/README.md#web) · [Source](../../CommandLayer.spoon2/plugins/browser.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Browser%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of the browser, for its tabs.
- Allow [Full Disk Access](../using.md#permissions) for bookmarks and history.

<!-- Written by hand from here on. -->

- **Tabs** lists the open tabs of Safari and the Chromium browsers, and a pick goes to one.
- **Bookmarks** and **History** find the pages of Chromium browsers. Hammerspoon needs [Full Disk Access](../using.md#permissions) for them.
- A web address that you type in the first list is a row, and so is a web search for your text.
- "Copy URL" and "Copy as Markdown Link" take the page in front, or a tab under `cmd+k`.

New Tab, New Window and New Private Window work from any app. They use the browser in front, or else your default browser, for Safari and Chromium browsers. In Safari, New Private Window is found by its English name in the menu.

"Search Google Scholar" asks for a text and searches for it. GitHub, npm, MDN and Stack Overflow have a search too, and you can [change these links or add your own](quicklinks.md#your-own-links). A link can go to its tab when the page is open already, or open in an app that you choose.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Close Tab | `browser.closeTab` |
| Copy as Markdown Link | `browser.copyMarkdownLink` |
| Copy URL | `browser.copyUrl` |
| Go to Tab | `browser.goToTab` |
| New Private Window | `browser.newPrivateWindow` |
| New Tab | `browser.newTab` |
| New Window | `browser.newWindow` |
| Open in Browser | `browser.open` |
| Search the Web for… | `browser.searchWeb` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Bookmarks |  | The bookmarks of your browsers. Hammerspoon needs Full Disk Access for them. | `bookmarks` |
| History |  | The pages you visited, latest first. Hammerspoon needs Full Disk Access for them. | `history` |
| Tabs |  | The open tabs of your browsers. Return goes to the tab. | `tabs` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `browser.application` |  | The bundle id of the browser a URL opens in; empty for the default browser. |
| `browser.historyLimit` | `300` | How many pages of history are read from each browser, the latest first. |
| `browser.profile` | `"Default"` | The browser profile bookmarks and history are read from. |
| `browser.searchUrl` | `"https://duckduckgo.com/?q=%s"` | The address of a web search; %s is the text. |

## What leaves this Mac

What you search for goes to the search engine in `browser.searchUrl`.

## More like this

[IMDb](imdb.md) · [Quicklinks](quicklinks.md) · [Site Commands](sites.md) · [Web View](webview.md) · [yt-dlp](ytdlp.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `tab`, `url` (with `url`).
- Context keys: `activeTab`, `url`, `pageTitle`.
- `browser.open` with `{ page, application, revealIfOpen }` (a bundle id in place of the browser; go to the tab that shows the page), `browser.searchWeb`; the **History** picker is not in the entry picker, and its rows save no URL.

<!-- Written by hand up to here. -->
