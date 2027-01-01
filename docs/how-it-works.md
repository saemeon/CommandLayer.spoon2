# How it works

**Commands act on items.** An item is a thing such as an app, a window, a file or a browser tab. A command opens it, moves it or sends it. Some commands need no item, such as Lock Screen.

Everything that the launcher can find is an item in its **catalog**. Each item has a **kind**, such as `app`, `file` or `command`: a command is the kind that can run. Whatever you type, say or press ends in one command, or in nothing.

```text
 you type ──▶ match and rank ──▶ you pick a row ─┐
 you speak ─▶ match ─────────────────────────────┼─▶ command ─▶ ask ─▶ check ─▶ run ─▶ the tool
 you press a command's own key ──────────────────┘
```

There are three ways to a command, and one way from there on. Each rule below has its place on this way.

- [The parts](#the-parts) and [who decides what](#who-decides-what)
- [Loading](#loading), [opening](#opening), [the rows](#the-rows), [picking](#picking), [running](#running-a-command)
- [`when` and `requires`](#when-and-requires), [conditions](#conditions)
- [Keys](#keys), [voice](#voice), [settings and mistakes](#settings-and-mistakes)

## The parts

You open the launcher, type `mail` and see this:

```text
 mail
 ───────────────────────────────
 Mail                   Running     ◀── kind: app
 Share: Send by Email               ◀── kind: command
```

Both rows are items. Mail is an app, and "Send by Email" is a command. These parts are behind it:

| Part | Here | In general |
| --- | --- | --- |
| **List** | what you look at: the first list, Root | It shows the rows of its sources. The settings call it a picker. |
| **Source** | `apps`, which finds the apps on your Mac | Where rows come from: a function that provides them. |
| **Item** | Mail | One thing in the catalog. It has a kind, here `app`. A plugin chooses the words for its kinds. |
| **Command** | Open, and with `cmd+k` also Quit and Hide | Something to do, with a function that does it. In a list it is an item too, so `cmd+k` works on it, for example to give it a key. |
| **Row** | the line with Mail | It shows an item, and says what return does. |
| **Context key** | "this app is running" | A fact with a name. Because of this one, Quit is offered for Mail only while Mail runs. |

```mermaid
flowchart LR
    list["<b>List</b><br>Root"] -- shows the rows of --> source["<b>Source</b><br>apps"]
    source -- provides --> row["<b>Item</b><br>Mail"]
    row -- "return" --> open["<b>Command</b><br>Open"]
    row -- "cmd+k" --> quit["<b>Command</b><br>Quit"]
    fact["<b>Context key</b><br>is it running?"] -- "decides if it is offered" --> quit
```

A **plugin** brings such parts along. The plugin Apps brings all of the ones above but the list: it adds its rows to Root, as many plugins do.

**Plugins fit together without knowing each other.** Mail says "I am an `app`", and Quit says "I take an `app`". That is enough for `cmd+k` to offer it. In the same way "Send with AirDrop" is offered on every file, whichever plugin found the file. If you write a command that takes an `app`, it is under `cmd+k` on Mail too.

The other words you meet build on these parts:

| Word | What it is | Example |
| --- | --- | --- |
| Action | a command, offered for an item | Quit, on Mail |
| Keybinding | a key for a command | `ctrl+alt+q` for Quit |
| Question | a list or a field for what a command still needs | the repository, for "Git: Pull" |
| Favorite, alias | a row for something you named in the settings | `m` for Mail |
| Fallback | a command that takes your text when nothing matches | "Search the Web for …" |

## Who decides what

| Decision | Who decides |
| --- | --- |
| Which rows there are | the source |
| Which of them match | the core |
| In which order they come | the ranker |
| How they look | the presenter |
| What a pick does | the row |
| What has to be known and true first | the command |
| How the work is done | the tool |
| Names, keys, and what is switched off | you |

The **core** connects these parts and keeps the order of the steps. It knows no app and no tool, and it never calls Hammerspoon: the **host** does that for it. Ranker and presenter come from plugins and can be replaced. If one of them fails, the core goes on without it.

## Loading

Plugins load in this order:

1. the shipped plugins
2. the files in your folder `plugins/`
3. `plugins` in your `init.js`
4. the plugins that Spoons bring

Then your settings are checked, and your keys come after those of the plugins.

- The ids of commands and the names of sources start with the name of their plugin, so they cannot clash.
- If two plugins have the same name, the first counts and you see a problem. The same holds for context keys and the theme.
- If two lists, rankers or presenters have the same name, the last one replaces the other, without a message.
- Of a plugin that is switched off, only its settings are known.
- A Spoon without a plugin takes part too. Each of its actions becomes a row.

All of this happens again when you save one of your JSON files. A changed plugin file needs a reload of Hammerspoon.

## Opening

```text
          the launcher's key      a row, cmd+k       something is missing
 closed ───────────────▶ first list ─────▶ next list ─────▶ question ─────▶ run, closed
        ◀───────────────            ◀─────           ◀─────
                           escape: one step back
```

- The launcher opens with the first list, which is `quickOpen.defaultPicker`.
- In the first list, a text that starts with a prefix shows the list of that prefix. The longest prefix wins.
- A list that a row opens, the actions of a row and a question are each one level. Escape goes back one level. A click on another app closes everything.
- If you close the first list without a pick, your text is there again for 90 seconds (`quickOpen.preserveInput`).
- While the launcher is open, it keeps what it knows: a context key is read when it is first needed, and not again.

## The rows

A source has one of three modes:

| Mode | When it is asked | Who selects the rows |
| --- | --- | --- |
| `list` | once for each level | the core matches them with your text |
| `search` | for each text | the source |
| `actions` | for one item, at `cmd+k` | the source |

The launcher does not wait for a slow source: its rows join when they are there. A plugin can say that its rows have changed (`cl.invalidate`), and the source is asked again.

**Matching** decides whether a row fits. The core compares your text with the title, the search words and the synonyms of the title. **Ranking** decides the order.

| | With no text | With a text |
| --- | --- | --- |
| 1 | the `sections` of the list, such as Favorites | aliases |
| 2 | what you used last, then the rest | the rows that match, the best first; your use counts too |
| 3 | rows of `search` sources | rows of `search` sources |
| If there are none | | rows that match with a typing mistake, then the fallbacks |

- A row that something is missing for comes last, and says what it needs.
- A list with `"order": "given"` keeps the order of its sources until you type.
- Rows of a `search` source keep the order of that search. Your use does not change it.

The settings are under [Search and ranking](configuration.md#search-and-ranking).

## Picking

| The row names | Return does this |
| --- | --- |
| a list | opens it |
| a command | runs it |
| nothing | shows its actions |

- `shift+return` does the same and keeps the launcher open.
- `cmd+k` shows the actions: those for this kind of item first, then those for any item.
- The pick is remembered for the order at once, also if you then leave the question. "Run without History" remembers nothing.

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

Escape and "no" go back to the question before. If there was none, nothing runs.

**An argument** gets the first of these that there is:

1. a value that the key, the row or the call gives
2. the item that you picked, or the highlighted one if you pressed a key. If the highlighted item cannot be used, you read so and nothing runs
3. the text you typed, if the command was offered for that text
4. what is in front of you (`current`), such as the window. After a pick, only if the command prefers it
5. nothing, if the argument is optional
6. your answer to a question

**After the run** the launcher is closed. A command or a row can keep it open with `after`: `stay`, or `back` for one level up.

**If something fails**, while it asks or while it runs, you read why in an alert. Closing the launcher does not stop a command that runs or waits.

A command can run others. `runCommands` runs several, one after the other, and stops at the first that fails.

## `when` and `requires`

**`when` decides what is offered. `requires` decides what can run.**

| | `when` | `requires` |
| --- | --- | --- |
| The question | Does it make sense here? | Can it work now? |
| Example | Quit is offered for an app that runs | Connect needs the program `tailscale` |
| Looked at | when rows are drawn | each time the command runs |
| If it is not true | there is no row | it is made true, or you read why not |
| With a key or a call | not looked at; give the key its own `when` | looked at too |
| If the fact is not known yet | it counts as not set, so `!key` is true | it is not met, also for `!key` |

What happens with something that is required depends on its context key:

| The context key | In the list | At the run |
| --- | --- | --- |
| answers at once (`instant`), such as an installed program | the row says "Needs …" and comes last | checked before any question |
| names a command that changes it, such as a VPN | nothing to see | made true after the questions |
| neither | nothing to see | checked after the questions |

- To make a condition true, the core runs the command that the context key names. It looks each second for up to 30 seconds. If that command fails or the time is over, you read why.
- Several conditions are met one after the other. `a && b` is two conditions.
- Only `key` and `key == 'value'` can be made true. Anything else is only checked.
- `"<command>.requires"` in your settings replaces the conditions of the command, not those of its plugin.

## Conditions

`when` and `requires` are written as in VS Code:

| You write | It is true when |
| --- | --- |
| `key` | the key is set: not missing, not `false` and not empty |
| `key == 'text'`, `key != 'text'` | the value is this text, or is not |
| `key < 3`, `<=`, `>`, `>=` | both are numbers, and it holds |
| `key =~ /text/i` | the regular expression finds something |
| `key in other`, `key not in other` | the other value is a list that has it, or does not |
| `!a`, `a && b`, `a \|\| b`, `( )` | as you expect |

A name stands for the first of these that exists: a fact about the open list (`hasQuery`, `activePicker`), the kind of the item (`viewItem`), a setting (`config.<setting>`), a context key, or a field of the item. You can [add context keys of your own](configuration.md#what-a-command-requires).

## Keys

- With `"global": true` a key works in every app. Without it, it works while the launcher is open.
- While the launcher is open, keys without `global` come before global ones.
- If several entries have the same key, the last one whose `when` is true counts. Yours come after those of the plugins.
- `"command": "-<id>"` takes a key away.
- In the open launcher, a key gives its command the highlighted item.
- While a question is open, the keys of other commands do nothing.
- A sequence such as `ctrl+alt+k m` needs `global`. After the first key, tiles show what can follow.
- A global key is taken from every app, also where its `when` is false.

## Voice

Voice is a plugin. The Spoon VoiceInput gives it the text, and matchers take the place of typing and picking. They are asked in the order of `voice.matchers` until one finds rows:

| The matcher finds | What happens |
| --- | --- |
| one row, and is certain | the command runs, with its questions as always |
| several rows, or is not certain | a list, which you answer by hand, with "yes" or with a number |
| nothing, and no other does | the first list opens with your words |

## Settings and mistakes

Plugins declare the settings, the core checks them, and you or the settings window write them.

| What is wrong | What counts | Where you see it |
| --- | --- | --- |
| a value in `settings.json` | the default | an alert, and "Show Problems" |
| an entry of a list, or a key | the other entries | the same |
| a file that cannot be read | the defaults, or no keys of yours | the same |
| a ranker or presenter that fails | the match alone, or the simple list | "Show Problems" |
| a command that fails or cannot run | | an alert |
| a source that fails | no rows | Hammerspoon's console |

The use of rows and your last 100 texts are in `state.json`. Passwords are in the Keychain.

[Writing a plugin](plugins.md) shows how to declare each part, and [`devdocs/design.md`](../devdocs/design.md) has every field.
