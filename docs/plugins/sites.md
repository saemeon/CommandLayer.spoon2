<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Site Commands

Adds commands for one web page: a key of the page, or a script to run in it, for which the browser has to be a Chromium one. You write them in files in the folder sites, beside settings.json.

[Web](../plugins/README.md#web), [Your Own Entries](../plugins/README.md#your-own-entries) · [Source](../../CommandLayer.spoon2/plugins/sites.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Site%20Commands%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to press a key of the page.
- Allow [Automation](../using.md#permissions) of the browser, to run a script in the page.

<!-- Written by hand from here on. -->

<!-- Written by hand up to here. -->

## More like this

[Browser](browser.md) · [IMDb](imdb.md) · [Quicklinks](quicklinks.md) · [Web View](webview.md) · [yt-dlp](ytdlp.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- A command per entry of `sites/*.jsonc`, `sites.<site>.<title>`, offered while `url` matches; it presses the site's keys or runs its JavaScript.

<!-- Written by hand up to here. -->
