# How it works

**Commands act on items.** An item is a thing such as an app, a window, a file or a browser tab. A command opens it, moves it or sends it. Some commands need no item, such as `Lock Screen`.

Everything that the launcher can find is an item in its **catalog**. An item has a **kind**, such as `app` or `file`. Most commands are in the catalog too, as items of the kind `command`, so you can find them in the same way. Whatever you type, say or press ends in one command, or in nothing.

```text
 you type ──▶ filter and rank ──▶ you pick an item ─┐
 you speak ─▶ a matcher finds the item ─────────────┼─▶ command ─▶ ask ─▶ check ─▶ run ─▶ the tool
 you press a command's own key ─────────────────────┘
```

There are several ways to a command, and one way from there on. A script or an [event](../automate/events.md#commands-on-an-event) can run one too. Each rule below has its place on this way.

- [The parts](#the-parts), [who decides what](#who-decides-what) and [where the limits are](#where-the-limits-are)
- [Loading](#loading), [opening](#opening), [finding](#finding), [picking](#picking), [running](#running-a-command)
- [Conditions and requirements](#conditions-and-requirements), and [how to write them](#how-to-write-them)
- [Keys](#keys), [voice](#voice), [settings and mistakes](#settings-and-mistakes)

## The parts

You open the launcher, type `mail` and see this:

```text
 mail
 ───────────────────────────────
 Mail                   Running     ◀── kind: app
 Share: Send by Email               ◀── kind: command
```

Both rows are items. Mail is an app, and `Send by Email` is a command. These parts are behind it:

| Part | Here | In general |
| --- | --- | --- |
| **Item** | Mail | One thing in the catalog. It has a kind, here `app`. A plugin chooses the words for its kinds. Nothing can be done with an item that has no kind, except what its pick does. |
| **Command** | `Open`, and with `cmd+k` also `Quit` and `Hide` | What runs. Most are shown as an item too, so `cmd+k` works on them, for example to give one a key. |
| **Argument** | which app to quit | What a command needs to know, often an item. |
| **Source** | `apps`, which finds the apps on your Mac | Where items come from. |
| **List** | what you look at: the first list, Root | It shows the items of some sources, or a fixed set of commands. Some lists have a prefix. It can be drawn in its own way, such as a grid. The settings call it a picker, as VS Code does. |
| **Context** | Mail is running | What is true now, about your Mac or about an item. It is made of **context keys**: facts with a name. `tailscaleOn` is about your Mac, `appRunning` about an item. |
| **Condition** | Quit is offered only while the app runs | A test of the context, written in `when`. |
| **Requirement** | none here; for `Connect` the VPN's program is one | A condition that must be true before a command runs, written in `requires`. Another command can make some of them true. |

```mermaid
flowchart LR
    list["<b>List</b><br>Root"] -- shows the items of --> source["<b>Source</b><br>apps"]
    source -- gives --> row["<b>Item</b><br>Mail"]
    row -- "return" --> open["<b>Command</b><br>Open"]
    row -- "cmd+k" --> quit["<b>Command</b><br>Quit"]
    fact["<b>Context</b><br>is Mail running?"] -- "decides if it is offered" --> quit
```

A **plugin** brings such parts along. The plugin Applications brings the item, the commands, the source and the context key above. It has no list of its own: it adds its items to Root, as many plugins do.

**Plugins fit together without knowing each other.** Mail says "I am an `app`", and Quit says "I take an `app`". That is enough for `cmd+k` to offer it. In the same way `Send with AirDrop` is offered on every file, whichever plugin found the file. If you write a command that takes an `app`, it is under `cmd+k` on Mail too. A kind can also count as another: a project is a `folder` too, so what takes a folder takes a project. A source also says which kinds it gives (`kinds`). Only then is it asked when a command needs such an item.

The other words you meet build on these parts:

| Word | What it is | Example |
| --- | --- | --- |
| Command on a row | a command that `cmd+k` offers for an item | `Quit`, on Mail |
| Keybinding | a key for a command | `ctrl+alt+q` for Quit |
| Question | a list or a field for what a command still needs | the repository, for `Git: Pull` |
| Fallback | a command that takes your text when nothing matches | `Search the Web for …` |

Much of what the launcher does is no part of the core, but made of these parts. Favourites are an example: `Add to Favorites` is a command that takes almost any item, a source gives your favourites, and Root shows them first.

## Who decides what

| Decision | Who decides |
| --- | --- |
| Which items there are | the source |
| Which of them stay when you type | the core, or the source if it does the search |
| In which order they come | the ranker, within the [order of the groups](#finding) |
| How they look | the presenter |
| What a pick does | the item |
| What has to be known and true first | the command |
| How the work is done | the tool |
| Names, keys, and what is switched off | you |

The **core** connects these parts and keeps the order of the steps. It knows no app and no tool, and it never calls Hammerspoon: the **host** does that for it. The **ranker**, which orders the rows, and the **presenter**, which draws the list, come from plugins. You can replace both. If one of them fails, the core goes on without it.

## Where the limits are

The launcher finds a command, asks for what is missing and passes it on. What needs more than that is a program of its own and belongs in a Spoon or an app. The launcher can then open it and run its actions.

| Not built in | What the launcher does |
| --- | --- |
| A chat with an AI | Opens your question in Claude, ChatGPT, Gemini or Perplexity |
| A history of the clipboard | Lists what the app [Maccy](https://saemeon.github.io/CommandLayer.spoon2/plugin-maccy.html) keeps, and pastes it |
| Text that appears while you type | Lists the snippets of the Spoon [Snippets](https://github.com/treyg/hs2-spoons), which does it |
| Notes | Finds and makes them in Apple Notes and Obsidian |
| Weather, flights or shares | Opens the page or app you choose, with a link of your own |

Ask three questions about an idea:

- **Does it watch or remember something all the time**, such as every key you type or every copy? Then it is a Spoon or an app.
- **Does it need a window of its own** to work in, such as a chat? Then it is a Spoon or an app.
- **Is it one action or one list** of something that exists already? Then it is a small plugin.

A Spoon needs no plugin to be in the launcher: the commands that it declares are found once it is loaded. If someone writes a Spoon for a chat with an AI, the launcher opens it that way.

## Loading

Plugins load in this order:

1. the shipped plugins
2. the files in your folder `plugins/`
3. `plugins` in your `init.js`
4. the plugins that Spoons bring

Then your settings are checked, and your keys come after those of the plugins.

The active [profile](../configure/settings.md#profiles) decides which files are read: its own `settings.json`, `keybindings.json`, `tasks.json` and `snippets/`. What it does not have comes from the profile Default. Your plugins are the same in every profile.

- The ids of commands and the names of sources start with the name of their plugin, so two plugins do not clash.
- If two plugins have the same name, the first counts and you see a problem. The same holds for context keys and the theme.
- If two lists, rankers or presenters have the same name, the last one counts and you see a problem. A plugin that replaces one on purpose says `replaces: true`, and then you see no problem.
- Of a plugin that is switched off, only its settings are known.
- A Spoon without a plugin takes part too. Each of its actions becomes an item.

All of this happens again when you save one of your JSON files. A changed plugin file needs a reload of Hammerspoon.

## Opening

```text
          the launcher's key      an item, cmd+k     something is missing
 closed ───────────────▶ first list ─────▶ next list ─────▶ question ─────▶ run, closed
        ◀───────────────            ◀─────           ◀─────
                           escape: one step back
```

- The launcher opens with the first list, which is `quickOpen.defaultPicker`.
- In the first list, a text that starts with a prefix shows the list of that prefix. If several lists fit, the longest prefix wins. A command can have a prefix too. It counts only if no list fits, and the longest wins there too.
- A list that an item opens, the commands on an item and a question are each one level. `escape` goes back one level. A click on another app closes everything.
- If you close the first list without a pick, your text is there again for 90 seconds (`quickOpen.preserveInput`). This is also so if you click on another app from the commands on an item.
- While the launcher is open, it keeps what it knows about your Mac. It reads a context key when it first needs it, and again only when a command changes or requires it. It reads a fact about an item for each item.

## Finding

A source has one of three modes:

| Mode | When it is asked | Who filters |
| --- | --- | --- |
| `list` | once for each level | the core |
| `search` | for each text | the source |
| `actions` | for one item, at `cmd+k` | the source |

The launcher does not wait for a slow source: its items join when they are there. A plugin can say that its items have changed (`cl.invalidate`), and the source is asked again.

**Filter** decides what stays. The core compares your text with the title, the search words and the synonyms of the title. **Rank** decides the order.

| | With no text | With a text |
| --- | --- | --- |
| 1 | the `sections` of the list, such as Favorites | items that ask to be first, such as an alias |
| 2 | what you used last, then the rest | what fits your text, the best first; your use counts too |
| 3 | items of `search` sources | items of `search` sources |
| If there are none | | what fits with a typing mistake, then the fallbacks |

- An item that lacks something known at once, such as a program, says what it needs and comes last. A list of fixed commands keeps its order.
- A list with `"order": "given"` keeps the order of its sources until you type.
- Items of a `search` source keep the order of that search. Your use does not change it.

The settings are under [Search and ranking](../configure/search.md).

## Picking

| The item names | `return` does this |
| --- | --- |
| a list | opens it |
| a command | runs it |
| nothing | shows the commands on it |

- `shift+return` does the same and keeps the launcher open.
- `cmd+k` shows the commands on the item: those for this kind of item first, then those for any item.
- `cmd+shift+s` gives each item a checkbox, which `return` selects. `cmd+k` then shows the commands that take all of them.
- `cmd+shift+k` shows the commands that take the text you typed.
- The pick is remembered for the order once the command runs, and not if you leave its question. [A setting](../configure/search.md) changes that. `Run without History` remembers nothing.

## Running a command

A pick, a key, a spoken sentence and a call from a script all take this way:

```mermaid
flowchart TD
    start(["a pick, a key, a sentence or a call"]) --> possible["<b>1. Can it work here?</b><br>for example, is the program installed"]
    possible -- yes --> ask["<b>2. Ask</b> for each argument<br>that is missing"]
    ask --> sure["<b>3. Are you sure?</b><br>only some commands ask this"]
    sure -- yes --> close["<b>4. Close</b> the launcher,<br>unless the command keeps it open"]
    close --> true["<b>5. Make true</b> the rest<br>of what it requires"]
    true --> run(["<b>6. Run</b>"])
    possible -- no --> refused(["you read what it needs"])
    true -- "not possible" --> refused
    ask -- "escape" --> left(["nothing runs"])
    sure -- "no" --> ask
```

![Git: Checkout to… is picked, and the launcher asks for the repository and then for the branch](https://saemeon.github.io/CommandLayer.spoon2/example-git-1.svg)

If a command asks several questions, the launcher says which one this is, such as `New File from Template 1/2`: below the rows, or in the field if there is no such line. `escape` and "no" go back to the question before. If there was none, nothing runs.

**An argument** gets the first of these that there is:

1. a value that the key, the item or the call gives
2. the item that you picked, or the highlighted one if you pressed a key. If the highlighted item has the right kind but cannot be used, a message says so and nothing runs. An item of another kind is ignored: with Mail highlighted, a key for `Window: Close` closes the window in front
3. the text you typed, if the command was offered for that text
4. what is in front of you (`current`), such as the window. After a pick, only if the command prefers it
5. nothing, if the argument is optional
6. your answer to a question

**The launcher closes before the command runs.** A command or an item can keep it open with `after`: `stay`, or `back` for one level up.

**If something fails**, while it asks or while it runs, you read why in an alert. Closing the launcher does not stop a command that runs or waits. `Show Running Commands…` lists those that run, and stops the ones that can be stopped, such as `Make GIF…`. While one runs for more than a second, the icon in the menu bar is an hourglass. A command that still finds out what it works on, or what to ask you, does not run then.

**If two commands ask at the same time**, the second question comes after the first is answered or left.

A command can run others. `runCommands` runs several, one after the other, and stops at the first that fails. An item that one gives back, such as a new file, goes to the next one if that takes such an item. If the next one cannot use it, the sequence stops.

## Conditions and requirements

**A condition in `when` decides what is offered. A requirement in `requires` decides what can run.**

| | `when` | `requires` |
| --- | --- | --- |
| The question | Does it make sense here? | Can it work now? |
| Example | Quit is offered for an app that runs | Connect needs the program `tailscale` |
| Looked at | when the list is drawn | each time the command runs |
| If it is not true | it is not in the list | it is made true, or you read why not |
| With a key or a call | not looked at; give the key its own `when` | looked at too |
| If the fact is not known yet | it counts as not set, so `!key` is true | it is not met, also for `!key` |

What happens with a requirement depends on its context key:

| The context key | In the list | At the run |
| --- | --- | --- |
| answers at once (`instant`), such as an installed program | the item says "Needs …" and comes last | checked before any question |
| names a command that changes it, such as a VPN | nothing to see | made true after the questions |
| neither | nothing to see | checked after the questions |

- To make a condition true, the core runs the command that the context key names. It looks each second for up to 30 seconds. If that command fails or the time is over, you read why.
- Several requirements are met one after the other. `a && b` is two requirements.
- Only `key` and `key == 'value'` can be made true. Anything else is only checked.
- `"<command>.requires"` in your settings replaces the requirements of the command, not those of its plugin.

### How to write them

`when` and `requires` are written as in VS Code:

| You write | It is true when |
| --- | --- |
| `key` | the key is set: not missing, not `false` and not empty |
| `key == 'text'`, `key != 'text'` | the value is this text, or is not |
| `key < 3`, `<=`, `>`, `>=` | both are numbers, and it holds |
| `key =~ /text/i` | the regular expression finds something |
| `key in other`, `key not in other` | the other value is a list that has it, or does not |
| `!a`, `a && b`, `a \|\| b`, `( )` | as you expect |

A name stands for the first of these that exists:

1. a fact about the open list (`hasQuery`, `activePicker`)
2. the kind of the item (`viewItem`)
3. a setting (`config.<setting>`)
4. a context key
5. a field of the item

You can [add context keys of your own](../configure/entries.md#what-a-command-requires).

## Keys

- With `"global": true` a key works in every app. Without it, it works while the launcher is open.
- While the launcher is open, keys without `global` come before global ones.
- If several entries have the same key, the last one whose `when` is true counts. Yours come after those of the plugins.
- `"command": "-<id>"` takes a key away.
- In the open launcher, a key gives its command the highlighted item.
- While a question is open, only the launcher's own keys work, such as `cmd+k`.
- A sequence such as `ctrl+alt+k m` needs `global` and the Spoon KeyPanel. After the first key, tiles show what can follow.
- A global key is taken from every app, also where its `when` is false. A modifier by itself, such as `shift shift`, still works in the other apps.

## Voice

Voice is a plugin. The Spoon VoiceInput gives it the text, and matchers take the place of typing and picking. They are asked in the order of `voice.matchers` until one finds items:

| The matcher finds | What happens |
| --- | --- |
| one item, and is certain | the command runs, with its questions as always |
| several items, or is not certain | a list, which you answer by hand, with "yes" or with a number |
| nothing, and no other does | the first list opens with your words |

## Settings and mistakes

Plugins declare the settings, the core checks them, and you or the settings window write them.

| What is wrong | What counts | Where you see it |
| --- | --- | --- |
| a value in `settings.json` | the default | an alert, and `Show Problems` |
| an entry of a list, or a key | the other entries | the same |
| a file that cannot be read | the defaults, or no keys of yours | the same |
| a ranker or presenter that fails | the best fit alone, or the plain list | `Show Problems` |
| a command that fails or cannot run | | an alert. A program that ends with an error is silent, unless the command says so |
| a source that fails | no items | Hammerspoon's console |

What you use and your last 100 texts are in `state.json`. Passwords are in the Keychain.

[Write a plugin](../write/plugin.md) shows how to declare each part, and the [plugin reference](../write/reference.md) has every field.
