# Design

Why the launcher is built as it is. This page has reasons only. What each part does is elsewhere:

- [How it works](../docs/use/how-it-works.md): the words, the parts and the rules, for everyone.
- [Plugin reference](../docs/write/reference.md): the contract between the kernel and its plugins, with every field.
- [log.md](log.md): each decision with its date, and what was rejected.

Where a page and the code differ, the code is right.

## Goal

A keyboard launcher for macOS on Hammerspoon 2, which dispatches to tools that exist. A plugin has code of its own only where no tool does the job.

It keeps VS Code's vocabulary: commands run by id, `when` clauses over context keys, `settings.json`, `keybindings.json`, `tasks.json`, snippets and profiles. A person who knows VS Code knows the files, and an author has names that are known. Where a name means something else here, the reference says so.

It replaces the Lua launcher `CommandLayer.spoon` for Hammerspoon 1. No code of that was ported line by line.

## Layout

```
CommandLayer.spoon2/        the Spoon; only this folder is installed
  core/                     the kernel; never touches `hs`
  host/                     everything that touches `hs`
  lib/                      helpers that plugins import
  pages/                    the settings window and the start page
  plugins/                  one file for each plugin
tests/                      Node tests of core/ and the plugins on a fake host; app/ has checks on the real Mac
tools/                      the build, the lint and the website
docs/                       the documentation by hand
devdocs/                    this page, the log and plans
```

- **The kernel never touches `hs`,** so it and every plugin run in Node. The tests need no Mac and take seconds. What only a Mac can show is small, and is in `host/`.
- **`core/kernel.js` has what shares the state of the open launcher:** the registries, the levels, the questions and the keys. What needs only a few values has a file of its own and gets them as arguments: `view.js` (what is drawn of a level), `checks.js` (mistakes, and why a key does nothing), `declaration.js` (the form of a plugin), `running.js` (the commands that run now), `requires.js`, `match.js` and `settings.js`. Two files for the kernel itself would share about 35 variables. `tests/size.test.js` limits its length, so that it does not grow unseen.
- **Each of the launcher's own commands has one entry,** in the table `controls` of the kernel: what it does in the open list, and what it does when a plugin calls it.
- **The kernel names no plugin, list or kind.** What it knew by name could not be replaced, and every new kind would change it.
- **A plugin is a declaration.** The kernel can check it, show it in the settings window, document it and leave it out without running it. Code is only in `run`, in sources and in getters.

## Commands on items

An argument says which items it accepts. From this one declaration come both ways in: `cmd+k` on a row offers the command, and the command picked by name asks for an item. So any plugin can add commands for the kinds of another one, and neither names the other. "Action" is no type of its own for the same reason.

Everything that runs is a command with an id. So a key, an alias, a script, the voice and a favourite all work for it without more code.

**The highlighted row is never replaced.** If a key is pressed on a row of the right kind that the command cannot take, the command is refused. Taking what is in front in its place would act on something that the person does not look at.

**An error is an alert, and nothing runs.** This holds for each step before `run` too.

## `when` and `requires`

`when` decides what is offered, and `requires` what can run. They are apart because they fail differently: what makes no sense here is left out without a word, and what is missing is made true or named.

- A context key reports and a command acts, as in VS Code. So a key has no setter: it names the command that changes it.
- The setting `<command>.requires` takes the place of what the plugin says, as each person has a network and devices of their own. The program that a plugin needs is no matter of taste, so no setting takes it away.
- What holds or does not hold at once is checked before the first question. Nobody should answer three questions and then read that a program is missing.

## Sources

The launcher waits for no slow source. `list` is for what is there, `search` for what another program finds better, `actions` for what only the item itself knows, such as the actions that Maccy gives for a copy. For all else a command that takes the kind is enough.

`cl.invalidate` is one mechanism for late rows, live rows and the state of a panel.

## Several rows at once

Selected rows take the place of the highlighted one, and no other rule changes: a command has to accept each of them. It has to say `canPickMany`, as one written for a single item would else act on the first only. Selecting is a mode, as `return` cannot both run a row and mark it.

## Results

What `run` returns is also how commands work together. `runCommands` gives an item that one command returns to the next, as if the person had picked it. So a sequence needs no language of its own. If the next command cannot use the item, the sequence stops: to take what is in front would send the wrong file.

## Files of a person

- Only the settings window and a few commands write the JSON files, and only when the person changes something. Comments and layout stay. A file with a mistake is not written.
- A wrong value is left out, and the rest counts. A mistake is shown to the person, as nobody reads a log.
- Settings, keys, tasks and snippets are files, so they fit into a repository of dotfiles. What belongs to one Mac is in `state.json` and in Hammerspoon's own settings.

**Profiles.** A profile is a folder with the same files, and not a layer over the usual ones. Each file is there as a whole or comes from Default, so a person can see which one counts. Which profile is active stays on each Mac. Plugins are the same in every profile, as they are code, and a profile switches them by its settings.

**Secrets.** A secret is in the Keychain and in no file, as the files are shared. It is entered in macOS's dialog, and goes through no argument of a program, where others could read it. This hides it from other apps and not from plugins: all code in Hammerspoon can read the same. Passwords of a password manager stay there. The launcher has their names, and reads a value only when it is picked.

## Keys

- No letter is a hotkey until the first key of a sequence was pressed. So only the first chord is taken from other apps.
- A modifier by itself needs every key press to be watched. So this is on only while such a key is set.
- A tap is known only once the modifier is let go, as until then it can become part of another key.

## Matching and ranking

Matching is the kernel's, as every list needs it, and it runs for each letter: fzf in JavaScript, called directly. Both the text and the title are prepared in the same way first, or a title would not match itself.

The order is a matter of taste, so a ranker from a plugin decides it. The kernel keeps what the ranker stores and never reads it.

fzf gives only its best place in the title and the hidden words together. So the title is matched by itself too, and the better of the two counts.

## From a text to what runs

The search orders what a person looks at. A spoken sentence has to say which single row may run unseen. These are two questions, so each has a matcher of its own. Only a row that is certain runs; anything else is a list. `lib/sentence.js` has the way of a sentence, and knows neither where the text came from nor how a matcher works.

## Presenters

The kernel decides which rows there are, in which order, and which level leads where. A presenter draws exactly that. So a list, a grid and a panel of keys show the same lists, and a plugin does not know how its rows are drawn. If the chosen presenter fails, Hammerspoon's chooser takes over: without a list nobody could repair the settings.

Theme and icon themes are data from plugins too. The theme has one place, so what a plugin draws fits the list.

A panel is turned into ordinary commands, sources and lists by `lib/panel.js`. The kernel knows nothing more of it. So a Spoon, which cannot load our files, can bring one.

A plugin that wants a surface of its own needs no presenter: its command runs after the launcher has closed and opens a window through the host. The app in front gets the focus back a moment later, so a command that presses keys waits 0.1 seconds.

## Other Spoons

A Spoon should have to do nothing to be in the launcher. So its `bindings`, which Hammerspoon knows already, become commands. With `commandLayer` it brings a whole plugin. Its other methods are not listed, as nothing says what they are for.

**Plugin or Spoon.** Before a plugin is written, look for a Spoon that does the job, in the log under "Spoons worth using" and in [awesome-hs2](https://github.com/hugoh/awesome-hs2).

- Use a Spoon when it saves real work: state that it keeps, a window that it draws, a protocol that it speaks. That logic is not written again.
- Dispatch is a plugin here, also at 100 lines or more. One more Spoon is one more thing to install, to update and to trust.
- What would be of use on a hotkey without the launcher is written without `cl`, so that it can become a Spoon.

## Left out

Matchers for typed text that a plugin brings.
