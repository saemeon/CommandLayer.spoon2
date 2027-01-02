<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Linear

Lists the open issues that are assigned to you in Linear, and finds any issue by its text. Opens one, or copies its ID, link or branch name. Needs an API key that you make in Linear, and changes nothing there.

[Work with Others](../plugins/README.md#work-with-others) · [Source](../../CommandLayer.spoon2/plugins/linear.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Linear%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).

<!-- Written by hand from here on. -->

## Your token

Make a personal API key in Linear's settings, under [Security & Access](https://linear.app/settings/account/security). The permission "Read" is enough. If you cannot make one, an admin of the workspace has to allow keys of members.

Enter it with "Set Token…". It is kept in the [Keychain](../configuration.md#keys-and-tokens).

## Use it

- **Linear** lists the open issues that are assigned to you. A text searches all issues. Pick one to open it. `cmd+k` copies its ID, its link or its branch name.
- "Linear: New Issue…" opens Linear's own page with your title.
- The launcher changes nothing in Linear.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Copy Branch Name | `linear.copyBranchName` |
| Copy Issue ID | `linear.copyId` |
| Copy Link | `linear.copyLink` |
| New Issue… | `linear.newIssue` |
| Open in Linear | `linear.open` |
| Remove Token | `linear.removeToken` |
| Set Token… | `linear.setToken` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Linear |  | Your open issues in Linear, and a search of all issues. | `linear` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `linear.token` |  | Your personal API key, with the permission Read. Make one at linear.app/settings/account/security. It is kept in the macOS Keychain; enter it with the command "Set Token…". |

## What leaves this Mac

Your token and what you search for go to Linear.

## More like this

[Notion](notion.md) · [Share](share.md) · [Slack](slack.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `linearIssue` (with `identifier`, `url`, `branchName`).
- `linear.open`, `linear.copyId`, `linear.copyLink`, `linear.copyBranchName` with `{ issue }`, `linear.newIssue` with `{ query }`; the source `linear.issues`, a search; off as shipped. Read only.

<!-- Written by hand up to here. -->
