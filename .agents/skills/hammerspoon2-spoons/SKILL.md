---
name: hammerspoon2-spoons
description: The conventions for a Hammerspoon 2 Spoon as a package (spoon.json, init.js, init.d.ts, its exports, hotkeys and lifecycle) and for the tooling from Spoons2Template. Use for work on `CommandLayer.spoon2/init.js` or `spoon.json`, on a new Spoon, or on the lint, the build and the workflows. Not needed for a plugin in `plugins/`, for `core/` or for the pages in `docs/`, where AGENTS.md and docs/write/ have the rules.
---

# Hammerspoon 2 Spoons

This repository has one Spoon for [Hammerspoon 2](https://github.com/Hammerspoon/Hammerspoon2), `CommandLayer.spoon2`, and the tooling that checks and documents it, which comes from [Spoons2Template](https://github.com/Hammerspoon/Spoons2Template). The rules for the launcher inside the Spoon, its kernel and its plugins, are in [`AGENTS.md`](../../../AGENTS.md).

## Read the guide first

How Spoons work (`spoon.json`, `init.js`, `hs.spoons.load()` and `use()`, the lifecycle, settings, `bindings` and `defaultHotkeys`, and what to put in `init()`, `start()`, `stop()` and `shutdown()`) is described in the **Spoons guide**. Read it before writing or reviewing a Spoon, rather than working from memory or from Hammerspoon 1's Lua Spoons, which differ in many ways:

- Spoons guide: https://www.hammerspoon.org/2/main/js/spoons-guide.html
- Getting started (object lifecycle, `require()`, hotkeys, timers): https://www.hammerspoon.org/2/main/js/getting-started.html
- API reference: https://www.hammerspoon.org/2/main/js/

The guide is the authority on Spoons. If anything here seems to disagree with it, follow the guide, and say so.

For exact API signatures, read `types/hammerspoon.d.ts` (run `npm run types` to download it), which declares every `hs.*` module, function and type. Check every API you use against it: Hammerspoon 2's API is not Hammerspoon 1's, and names that look plausible often don't exist.

## What this repository adds

The guide covers Spoons in general. On top of that, this repository's tooling expects:

1. **Each Spoon is a `Name.spoon2` directory**, at the top level or in `Spoons/`, whose `spoon.json` `name` is `Name`.
2. **`init.js` starts with a `/** */` overview comment**, before any code: a Markdown description of the Spoon, then one `@example` showing `hs.spoons.use("Name", {...})`. Several usages go in the same `@example`, separated by a blank line and a `// or, ...` comment. Don't put `source` in the examples: the docs add this repository's.
3. **`module.exports` is set once, at the top level, to an object literal**, directly or as `const spoon = module.exports = {...}`. Every export is a property of that literal, not added later, so the tooling can see it.
4. **Every export has a `/** */` comment**:
   - a setting: what it does, and `@type {...}` (its default comes from the code);
   - a method: on the property, or on the `function` it names (`start,` documents from `function start()`), with `@param {type} name Description` for each parameter and `@returns {type} Description`;
   - each action in `bindings`: a comment on it, or a `message`.
   Exports whose names start with `_`, or whose comment has `@private`, are left out of the docs.

5. **Each Spoon ships an `init.d.ts`**, built by `npm run build` (`tools/build.js`) from its code and JSDoc, and committed. It gives users whose config is written in TypeScript the Spoon's types: `hs.spoons.load("Name")`, `hs.spoons.use("Name", ...)` and `hs.spoons.Name` all know its settings, methods and actions. So that they're useful, write `@returns {typeof spoon}` (naming the variable `module.exports` is assigned through) for a method that returns the Spoon, so calls can be chained, and put `@satisfies {Record<string, HSSpoonHotkey>}` on `defaultHotkeys`. Never edit `init.d.ts` by hand.
6. **A Spoon can be written in TypeScript**, as `init.ts`, which ends with `export = spoon` instead of setting `module.exports`. `npm run build` compiles it, with strict checking, to `init.js`, which must be committed too; never edit that `init.js`. Write the same `/** */` comments as in JavaScript (the tooling reads them from the compiled `init.js`), but without `{types}`, which TypeScript ignores in `.ts` files. The template has an example: https://github.com/Hammerspoon/Spoons2Template/tree/main/TypeScriptExample.spoon2.

The template's `Example.spoon2` follows all of these: https://github.com/Hammerspoon/Spoons2Template/tree/main/Example.spoon2.

The page "Options in init.js" of the docs site is generated from these comments and `spoon.json`. So are the pages of the plugins and Spoons: change the plugin or the Spoon.

## Commands

Run `npm install` once, then:

| Command | What it does |
| --- | --- |
| `npm run lint` | Checks every `spoon.json` (`tools/validate-spoons.js`) and lints the JavaScript with ESLint, including the Spoon rules in `tools/eslint-plugin-spoon.js` |
| `npm run build` | Builds every Spoon's `init.d.ts`, and compiles Spoons written in TypeScript to `init.js`. `npm run build:check` fails if any built file is out of date, as the Lint workflow does |
| `npm run typecheck` | Type-checks the Spoons against `types/hammerspoon.d.ts` with TypeScript. Advisory: it can flag code that works, so judge each error, but a misspelled `hs.*` name is always a real bug |
| `npm run versions` | Notes the version of each plugin, and refuses changed code without a new one |
| `npm run docs` | Builds the docs site into `_site/` |
| `npm test` | Tests the tooling (`tools/tests/`), and the kernel and every plugin on a fake host (`tests/`) |

What to run after a change is in `AGENTS.md`.

## Making changes

- **New Spoon**: a Spoon that is of use without the launcher belongs in [Spoons2](https://github.com/saemeon/Spoons2), not here. Copy the template's `Example.spoon2` (or `TypeScriptExample.spoon2`, for one written in TypeScript) to `Name.spoon2`, set `name`, `author`, `version` (start at `1.0.0`) and `description` (one short line) in `spoon.json`, then rewrite `init.js`. Set `minimumHSVersion` only if the Spoon needs an API added in a particular Hammerspoon 2 release.
- **Changing a Spoon**: bump `version` in its `spoon.json` for any change users should receive: `hs.spoons.update()` only reinstalls a Spoon whose version has changed. Use Semantic Versioning.
- **Settings** are read from the exported object each time they're used, never copied into variables, since users change them after the Spoon is loaded.
- **Nothing starts at the top level of `init.js`**: timers, watchers, hotkeys and UI belong in `start()` or methods users call. The `spoon/no-top-level-side-effects` lint rule checks the common cases.
- **Hotkeys are the user's choice**: export `bindings` (and optionally `defaultHotkeys`), never bind keys yourself.
- What only the running Hammerspoon 2 shows has checks in `tests/app/`, which a user starts (see `AGENTS.md`). Say which behaviour you couldn't test, so the user can try it, for example by loading the Spoon with `hs.spoons.use("Name", { path: "/path/to/Name.spoon2" })`.

## The tooling

- `tools/lib/extract.js` parses `init.js` and finds its overview, settings, methods, bindings and default hotkeys. The docs generator and lint rules use it, so a change to the conventions starts there.
- `tools/lib/discover.js` finds the Spoons, and works out the repository's `owner/repo` (from `$SPOONS_REPOSITORY`, `$GITHUB_REPOSITORY` or the `origin` remote) and docs URL (`$SPOONS_DOCS_URL`, or GitHub Pages').
- `tools/build.js` builds each Spoon's `init.d.ts` with TypeScript's `tsc` (from JSDoc, for a Spoon written in JavaScript), compiles Spoons written in TypeScript, and adds the `declare global` block that registers each Spoon in Hammerspoon 2's `HSSpoons` interface.
- `schema/spoon.schema.json` describes `spoon.json`, and matches what Hammerspoon 2 accepts.
- `.github/workflows/`: `lint.yml` (pull requests and pushes, including `npm run build:check`), `docs.yml` (publishes `_site/` to GitHub Pages), `template-updates.yml` (weekly, runs `tools/check-template-updates.js`, which opens an issue when the template has a release newer than `.github/spoons2-template.json`'s `version`) and `release.yml` (only in the template: drafts a release when that version changes).
- `.github/spoons2-template.json` records the template version this repository last took changes from. Only change its `version` when taking the template's changes, or when the user asks to skip them. In the template itself, bumping it is how a release is made.
