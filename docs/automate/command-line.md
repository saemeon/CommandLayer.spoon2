# Command line and agents

A terminal, a script or a coding agent such as Claude Code can run the commands of the launcher. There are two ways:

| | Limited: the address | Full: `hs2` |
| --- | --- | --- |
| Can run | the commands in `urlhandler.commands` | every command, and any JavaScript in Hammerspoon |
| Switched on with | the plugin URL Handler | `hs.ipc.start()` in your `init.js` |

Neither way tells the caller if the command worked.

Use the address, above all for an agent. **The list limits an agent only while `hs2` is off, and only if the agent cannot write your files.** The list is in `settings.json`, and [other entries run code too](agents.md#what-runs-code): a task, a shell command or a plugin that an agent writes does what the agent wants. So read what it changed there.

## The limited way

First switch on the plugin URL Handler and name the commands that may run, in `settings.json`:

```json
"urlhandler.enabled": true,
"urlhandler.commands": ["calendar.addReminder"]
```

> [!WARNING]
> Any web page can open such an address too, with arguments of its own. So never allow a command that runs what its arguments say, such as `shell.run`.

`open` then opens [the address of a command](events.md#the-address-of-a-command). This adds a reminder. `jq` encodes the arguments:

```bash
args='{"text":"Call Anna & Ben tomorrow at 9"}'
open "hammerspoon2://commandlayer?command=calendar.addReminder&args=$(printf %s "$args" | jq -sRr @uri)"
```

- `args` is a JSON object. If a command needs no arguments, leave out `&args=…`.
- The address that `Copy Link` copies has arguments only when the item has some. Otherwise look on [the page of the plugin](https://saemeon.github.io/CommandLayer.spoon2/extensions.html), under `For keys and plugins of your own`, or at `args` in the code of the plugin.
- Nothing comes back. The caller cannot read a list, and does not learn if the command worked. You see a message on the screen when an address is refused, and for most failures of a command.

## The full way

`hs2` is the command line tool of Hammerspoon 2. With it, a program runs JavaScript inside Hammerspoon.

> [!WARNING]
> `hs2` gives every program that can run it full control of Hammerspoon, and so of much of your Mac. There is no list of what is allowed, and macOS does not ask again. This is also true for an agent, which a page or a file that it reads can mislead.

It is off until your `init.js` has `hs.ipc.start()`. `hs.ipc.installBinary("/opt/homebrew/bin")`, run once in Hammerspoon's console, installs the command. [Hammerspoon's page on `hs.ipc`](https://www.hammerspoon.org/2/main/js/hs.ipc.html) has the details. Then this runs a command:

```bash
echo "hs.spoons.CommandLayer.executeCommand('calendar.addReminder', { text: 'Call Anna tomorrow at 9' })" | hs2 --no-prompt
```

It does not wait for the command, so it prints neither its answer nor its failure. To get an answer, see [a question from a script](#a-question-from-a-script).

To switch it off again, take `hs.ipc.start()` out and reload Hammerspoon.

## Tell your agent

Put this into the `CLAUDE.md` of your project, or into `~/.claude/CLAUDE.md` for all of them, and name the commands that you allow:

```markdown
## Command Layer
- To run a command of my launcher, use only: open "hammerspoon2://commandlayer?command=<id>&args=<JSON object, percent-encoded>"
- Allowed: calendar.addReminder with {"text": "…"}.
- Ask me before you run any other command, or one of these in a way I did not ask for.
- Never run hs2, and never change urlhandler.commands or other settings of the launcher.
- Nothing comes back. Do not say that it worked; say what you sent.
```

If an agent should change your settings or write a plugin, give it the page [For AI agents](agents.md).

An agent can still ignore this. It is only a request. What holds an agent back is the list in `urlhandler.commands`, within [the limits above](#command-line-and-agents).

## A question from a script

A shell script can ask you something in the launcher, with a list or a field, and go on with your answer. It uses `hs2`, the command line tool of Hammerspoon 2:

```bash
answer=$(mktemp)
echo "hs.spoons.CommandLayer.executeCommand('quickOpen.input', { placeholder: 'Which branch', options: ['main', 'test'] }).then((a) => hs.fs.write('$answer', JSON.stringify(a ?? null)))" | hs2 --no-prompt > /dev/null
until [ -s "$answer" ]; do sleep 0.1; done
cat "$answer"
```

- It prints your choice, such as `"test"`, or `null` if you close the launcher.
- Without `options` you type a text.
- `hs2` does not wait for an answer, so the answer goes through a file.
- `hs2` has to be switched on, and it gives programs much control: see [the full way](#the-full-way).

In `init.js` or in a Spoon it is shorter:

```js
const branch = await hs.spoons.CommandLayer.executeCommand("quickOpen.input", { placeholder: "Which branch", options: ["main", "test"] })
```
