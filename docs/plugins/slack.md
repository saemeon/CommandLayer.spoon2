<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Slack

Lists the channels and people of your Slack workspace, and opens one in Slack's app. A second list searches messages. It only reads, with the token of a small app of your own.

[Work with Others](../plugins/README.md#work-with-others) · [Source](../../CommandLayer.spoon2/plugins/slack.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Slack%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).

<!-- Written by hand from here on. -->

## Your token

Slack gives a token only to an app, so you make a small one for yourself:

1. Open [this page of Slack](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22Command%20Layer%22%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22user%22%3A%5B%22channels%3Aread%22%2C%22groups%3Aread%22%2C%22users%3Aread%22%2C%22search%3Aread%22%5D%7D%7D%7D). The name and the permissions are filled in. Pick your workspace and create the app.
2. Pick "Install to Workspace" and allow it. Some workspaces ask an admin first.
3. Copy the "User OAuth Token" under "OAuth & Permissions". It begins with `xoxp-`.

Enter it with "Set Token…". It is kept in the [Keychain](../configuration.md#keys-and-tokens).

## Use it

- **Slack** lists your channels and the people of the workspace. A pick opens it in Slack's app. The list is read again after an hour.
- **Slack Messages** finds messages, the latest first. It takes Slack's own words too, such as `from:@kim` and `in:#general`. Slack calls this way of searching old, so it could stop working.
- The launcher only reads, and sends no message.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy Link | `slack.copyLink` |
| Open in Slack | `slack.open` |
| Open Message | `slack.openMessage` |
| Remove Token | `slack.removeToken` |
| Set Token… | `slack.setToken` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Slack |  | Your channels and the people of your Slack workspace. | `slack` |
| Slack Messages |  | Searches the messages in Slack, the latest first. | `slackMessages` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `slack.token` |  | The User OAuth Token of your own Slack app. It begins with xoxp-. It is kept in the macOS Keychain; enter it with the command "Set Token…". |

## What leaves this Mac

Your token and what you search for go to Slack.

## More like this

[Linear](linear.md) · [Notion](notion.md) · [Share](share.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `slackChat` (with `type`, `team`), `slackMessage` (with `url`).
- `slack.open` with `{ chat }`, `slack.openMessage` and `slack.copyLink` with `{ message }`; the sources `slack.chats` and `slack.messages`; off as shipped. Read only.

<!-- Written by hand up to here. -->
