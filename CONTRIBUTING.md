# Contributing

Bug reports and pull requests are welcome, above all new plugins: a plugin connects the launcher to a tool that already exists. [Writing a plugin](docs/writing-plugins.md) shows how. For a larger change, open an issue first.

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
npm run docs        # the website, from the README and docs/
```

The tests load the Spoons of [Spoons2](https://github.com/saemeon/Spoons2) into the launcher when they find a clone of it beside this one, or in the folder that `SPOONS2` names. Without one, they skip that part, and the website you build has no pages of the Spoons and no pictures of the examples.

`npm run test:app` starts a launcher inside Hammerspoon 2 that has no window: the programs and files are real, the screen is not. It leaves your own launcher, your files and the keyboard alone. It needs the command line tool `hs2`, which [gives programs much control](docs/events.md#the-full-way). Everything else works without it.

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
  - what belongs to one plugin: the comment at the top of its file, [in this form](docs/writing-plugins.md#describe-it-in-the-file). The website makes its page from it
  - what a user sees or types in the launcher itself: `docs/using.md`
  - its settings and files: `docs/configuration.md`
  - events, widgets, scripts and agents that use the launcher: `docs/events.md`
  - how the core works, its parts and rules: `docs/how-it-works.md`
  - how a plugin is written: `docs/writing-plugins.md`, and the contract in `docs/plugin-reference.md`
  - a plugin's description, prefixes and settings: its declaration
- After a change to the Spoon, raise `version` in `spoon.json` and commit the files that `npm run build` and `npm run versions` change.

## Where things are

- [`docs/plugin-reference.md`](docs/plugin-reference.md): the contract between the kernel and its plugins. [`devdocs/design.md`](devdocs/design.md): how it is built, and why.
- [`devdocs/log.md`](devdocs/log.md): decisions and findings.
- [`ROADMAP.md`](ROADMAP.md): open work.
- [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md): instructions for coding agents such as Claude Code, which reads them by itself in a clone.

The repository is based on [Spoons2Template](https://github.com/Hammerspoon/Spoons2Template), whose tooling checks the Spoon.
