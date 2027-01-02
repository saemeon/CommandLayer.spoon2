<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Share

Sends the files selected in Finder, a link or the selected text, with AirDrop or as a new email. macOS's own window opens, and you check it there and send it.

[Work with Others](../plugins/README.md#work-with-others) · [Source](../../CommandLayer.spoon2/plugins/share.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Share%3A%20)

<!-- Written by hand from here on. -->

- "Send with AirDrop" sends the files selected in Finder, the selected text, or the page in front. A selection of more than 50,000 characters is too long: you read so, and nothing is sent. It is also under `cmd+k` on a file, a tab or a link. macOS's window opens and you pick the device there. Text arrives as a small file.
- "Send by Email" opens a new message with the same: the selected files as attachments, the text or the address.

## Emails you send often

```json
"share.mails": [
    { "title": "Send Mail to Work", "to": "me@example.com", "subject": "For work" }
]
```

Select files in Finder and pick Send Mail to Work: a new email opens with the files, the address and the subject. You check it and send it. Without files it takes the selected text, or the address of the page in front.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Send by Email | `share.email` |
| Send with AirDrop | `share.airdrop` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `share.mails` |  | Emails that you send often. Each is a row in the launcher that opens a new email with its address and subject, and what is selected. |

## What leaves this Mac

What you share goes to the person or device that you choose in macOS's window.

## More like this

[Linear](linear.md) · [Notion](notion.md) · [Slack](slack.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `share.airdrop`, `share.email` with `{ item }`, the email also with `{ to, subject }` (a file, link or text; without one `finderSelection`, `wholeSelectedText`, then `activeTab`).

<!-- Written by hand up to here. -->
