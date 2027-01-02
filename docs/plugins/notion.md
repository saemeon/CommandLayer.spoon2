<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Notion

Finds the pages and databases of your Notion by title and opens them. Without a text it lists what was edited last. Needs a token that you make in Notion, sees only the pages that you share with it there, and changes nothing.

[Work with Others](../plugins/README.md#work-with-others) · [Source](../../CommandLayer.spoon2/plugins/notion.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Notion%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).

<!-- Written by hand from here on. -->

## Your token

Make a connection at [app.notion.com/developers/connections](https://app.notion.com/developers/connections), with "API token" as its authentication method. Its token is on the tab Configuration. Then choose under "Content access" which pages it may see: it finds no others. Only an owner of the workspace can make a connection.

Enter it with "Set Token…". It is kept in the [Keychain](../configuration.md#keys-and-tokens).

## Use it

- **Notion** with a text finds pages and databases by title. Without a text it lists what was edited last. Pick one to open it.
- A new page takes a while until Notion's search finds it.
- `"notion.openIn": "app"` opens pages in Notion's app. Notion does not document the addresses for this, so it could stop working.
- The launcher changes nothing in Notion.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Open in Notion | `notion.open` |
| Remove Token | `notion.removeToken` |
| Set Token… | `notion.setToken` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Notion |  | The pages and databases of your Notion, by title. | `notion` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `notion.openIn` | `"browser"` | Where a page opens. |
| `notion.token` |  | The API token of a connection of yours. Make one at app.notion.com/developers/connections, and choose its pages there under Content access. It is kept in the macOS Keychain; enter it with the command "Set Token…". |

## What leaves this Mac

Your token and what you search for go to Notion.

## More like this

[Linear](linear.md) · [Share](share.md) · [Slack](slack.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `notionPage` (with `url`).
- `notion.open` with `{ page }`; the source `notion.pages`, a search; off as shipped. Read only, through `lib/account.js`.

<!-- Written by hand up to here. -->
