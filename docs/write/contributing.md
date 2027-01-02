# Contributing

Bug reports and pull requests are welcome, above all new plugins: a plugin connects the launcher to a tool that already exists. [Write a plugin](plugin.md) shows how. For a larger change, open an issue first.

## Setup

Requires [Node.js](https://nodejs.org) 22 or later. Hammerspoon 2 is not needed for the tests.

```sh
npm install
npm run lint        # spoon.json and the JavaScript
npm test            # the kernel and the plugins against a fake host
npm run test:app    # a few checks with the real Mac, in the running Hammerspoon 2
npm run test:keys   # those on keys with your real keyboard, after a dialog has asked you
npm run typecheck   # the Spoon against Hammerspoon 2's API
npm run build       # the Spoon's init.d.ts
npm run versions    # notes the version of each plugin, and refuses changed code without a new one
npm run docs        # the website in _site/, with a page for each plugin and Spoon
```

The tests load the Spoons of [Spoons2](https://github.com/saemeon/Spoons2) into the launcher when they find a clone of it beside this one, or in the folder that `SPOONS2` names. Without one, they skip that part, and the website you build has no pages of the Spoons and no pictures of the examples.

`npm run test:app` starts a launcher inside Hammerspoon 2 that has no window: the programs and files are real, the screen is not. It leaves your own launcher, your files and the keyboard alone. It needs the command line tool `hs2`, which [gives programs much control](../automate/command-line.md#the-full-way). Everything else works without it.

To run a clone in Hammerspoon 2, give its folder as `path` in place of `source`:

```js
hs.spoons.use("CommandLayer", { path: "~/CommandLayer.spoon2/CommandLayer.spoon2", hotkeys: "default", start: true })
```

## Rules

- `core/` never uses `hs`. Everything that does is in `host/`.
- The kernel names no plugin, picker or kind of item.
- A plugin contributes through its declaration only, and every action is a command run by id.
- If a tool already does the job, the plugin calls it.
- A mistake in a person's file is shown to them, not only logged.
- A plugin comes with a test in `tests/`. A bug fix comes with a test that fails without it.
- The documentation changes in the same commit as the code:
  - what belongs to one plugin: the comment at the top of its file, [in this form](plugin.md#describe-it-in-the-file). The website makes its page from it
  - everything else: [the page of its topic](#the-documentation)
  - a plugin's description, prefixes and settings: its declaration
- After a change to the Spoon, raise `version` in `spoon.json` and commit the files that `npm run build` and `npm run versions` change.

## The documentation

Each page has one topic and covers it, so it can be read alone and rewritten alone. A reader can do what the title promises without opening another page: repeat the few lines they need for that, and link to the rest. Explain the details in one place only. Where code is repeated, a test compares the copies. What belongs to one plugin is in its file, and what belongs to one Spoon in the Spoon.

| Page | What belongs there |
|---|---|
| [`README.md`](../../README.md) | what the launcher is, for someone who sees it for the first time, and the shortest way to install it |
| [`start/install.md`](../start/install.md) | how to install the launcher, the permissions of macOS, and missing programs |
| [`use/search.md`](../use/search.md) | how typing, lists and the keys of the open launcher behave |
| [`use/actions.md`](../use/actions.md) | what can be done with rows and texts |
| [`extensions/spoons.md`](../extensions/spoons.md) | how to switch on a plugin and load a Spoon, and the apps that plugins use |
| [`configure/settings.md`](../configure/settings.md) | the settings window, the files and where they are |
| [`configure/keys.md`](../configure/keys.md) | `keybindings.json` and `when` |
| [`configure/lists.md`](../configure/lists.md) | the setting `pickers` |
| [`configure/search.md`](../configure/search.md) | the settings for matching and order, aliases, favorites and fallbacks |
| [`configure/look.md`](../configure/look.md) | the settings for place and look |
| [`configure/entries.md`](../configure/entries.md) | which plugin takes which entries, placeholders, and `requires` |
| [`automate/events.md`](../automate/events.md) | addresses of commands, events and widgets |
| [`automate/command-line.md`](../automate/command-line.md) | scripts and agents that run commands |
| [`write/plugin.md`](plugin.md) | how a plugin is written, step by step |
| [`write/spoon.md`](spoon.md) | how a Spoon joins the launcher |
| [`write/how-it-works.md`](how-it-works.md) | the parts of the core and its rules |
| [`write/contributing.md`](contributing.md) | how to change the launcher itself, and this table |
| [`write/reference.md`](reference.md) | the contract between the kernel and its plugins: every field |

- A new page needs an entry in `GROUPS` in `tools/generate-site.js`, which makes the sidebar, and a line here. The tests check both, and every link.
- A page or a chapter that gets another name: add the old page to `MOVED` there, so that links from elsewhere still lead to it. Keep the headings where you can, as links name them.
- The pages of the plugins and Spoons, the lists and the settings are made from the code. Change them there.

## Where things are

- [`docs/write/reference.md`](reference.md): the contract between the kernel and its plugins. [`devdocs/design.md`](../../devdocs/design.md): how it is built, and why.
- [`devdocs/log.md`](../../devdocs/log.md): decisions and findings.
- [`ROADMAP.md`](../../ROADMAP.md): open work.
- [`AGENTS.md`](../../AGENTS.md) and [`CLAUDE.md`](../../CLAUDE.md): instructions for coding agents such as Claude Code, which reads them by itself in a clone.

The repository is based on [Spoons2Template](https://github.com/Hammerspoon/Spoons2Template), whose tooling checks the Spoon.
