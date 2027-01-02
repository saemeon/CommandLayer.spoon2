<!-- Made by tools/generate-pages.js (npm run reference). Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/secrets.js. -->

# Secrets

Copies or pastes a token or a password from Proton Pass, 1Password, Bitwarden or the Keychain, or the token of GitHub's command line tool. The list has only their names.

Version 0.2.0 · changed 2027-01-02

[Text](../plugins/README.md#text), [Developer Tools](../plugins/README.md#developer-tools) · [Source](../../CommandLayer.spoon2/plugins/secrets.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Secrets%3A%20)

## Before you start

- It can use Bitwarden's command line tool: `brew install bitwarden-cli`.
- Allow [Control of Other Apps](../using.md#permissions) to paste.

## How to use it

**Secrets** lists the names of what you keep in [Proton Pass](https://proton.me/pass), [1Password](https://1password.com), [Bitwarden](https://bitwarden.com) and the Keychain of this Mac, such as a token for GitLab. Return copies the secret. `cmd+k` has Insert, which pastes it into the app in front, and Show Value.

- **Proton Pass** needs its command line tool, which comes with a paid plan: `brew install proton-pass-cli`. The list then has a row to sign in, in the terminal and your browser. An entry with several secrets, such as a password and a hidden field, asks which one.
- **1Password** needs its app and its command line tool: `brew install 1password-cli`. In the app, turn on **Integrate with 1Password CLI** under Settings, Developer, and Touch ID under Settings, Security. The app then asks you, and not the launcher.
- **Bitwarden** needs its command line tool: `brew install bitwarden-cli`. The list has a row to sign in, in the terminal, and a row to unlock. It unlocks with Touch ID if Bitwarden's app allows that, and else asks for the master password. The tool shows what it last fetched, which it does after each unlock.
- **Keychain** has the passwords of the login keychain, as the app Keychain Access shows them. What apps made for themselves is left out. macOS asks before it gives one. Choose Allow: after "Always Allow", every program can read that one without a question. The passwords of Apple's app Passwords are not there, as Apple has no way for other programs to ask for them.
- **GitHub** has the token that [GitHub's command line tool](https://cli.github.com) signed in with.

`secrets.sources` says which of them you want, for example `["protonPass"]`. The names are `protonPass`, `onePassword`, `bitwarden`, `keychain` and `github`.

## What is private

- A secret is read when you pick it, and then only that entry. The launcher writes it nowhere, and keeps only which row you picked. Proton Pass and Bitwarden give the values together with the names; the launcher drops them at once.
- A copy is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. It stays on the clipboard until you copy something else.
- Insert puts back what you had copied before. It cannot paste into a password field, as macOS keeps other programs out of it: the secret is then copied, and you press `cmd+v`.
- Show Value shows it for ten seconds, to anyone who sees your screen.
- While Proton Pass's tool is signed in, other programs of yours can ask it too. `pass-cli session create-lock` locks it after some minutes without use, and `pass-cli logout` signs out.
- Bitwarden's tool gives a key that opens the vault. The launcher keeps it in memory only, and forgets it after 15 minutes without use and when it loads again. The master password goes to that tool and is kept nowhere. An entry with "Master password re-prompt" asks for it each time.

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Copy Secret… | Copies it, marked as private. | `secrets.copy` |
| Insert Secret… | Pastes it into the app in front, and puts back what you had copied. | `secrets.insert` |
| Show Value… | Shows the secret on the screen for ten seconds. | `secrets.show` |
| Unlock Bitwarden | Opens the vault for 15 minutes without use, with Touch ID or the master password. | `secrets.unlockBitwarden` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Secrets |  | The names of your secrets in password managers and the Keychain | `secrets` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `secrets.sources` | `["protonPass","onePassword","bitwarden","keychain","github"]` | Where your secrets are, in the order of the list. One that is not installed is left out. |

## What leaves this Mac

The tool of your password manager gets the names and the secret that you pick, from its app or its servers. The launcher sends nothing.

## Changelog

- 0.2.0 (2027-01-02): Has 1Password and Bitwarden.
- 0.1.0 (2027-01-02): Copies, inserts and shows secrets of Proton Pass, the Keychain and GitHub's tool.

## More like this

[Emoji](emoji.md) · [Large Type](largetype.md) · [Maccy](maccy.md) · [QR Code](qrcode.md) · [Read Aloud](say.md) · [Rewrite](rewrite.md) · [Selected Text](selection.md) · [Snippets](snippets.md) · [Text](text.md) · [Text from Screen](textcapture.md) · [Translate](translate.md)

## For keys and plugins of your own

- Kinds of rows: `secret` (without its value).
- `secrets.copy`, `secrets.insert` and `secrets.show` with `{ secret }`, an item or its id. The id of GitHub's token is `github`.
