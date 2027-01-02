# What a command requires

Some commands only work when something else is ready, such as a VPN that is on. You can tell the launcher what a command needs. Before it runs the command, it checks this and switches on what it can. This is an experiment, so the settings may change.

With this, `SSH: Connect` switches the VPN Tailscale on first:

```json
"ssh.connect.requires": ["tailscaleOn"]
```

`tailscaleOn` is a context key that comes with a plugin. You can add your own. This one says whether Docker runs, and how to start it:

```json
"contextKeys": {
    "dockerOn": { "title": "Docker", "check": "docker info", "command": "shell.run", "args": { "cmd": "open -a OrbStack" } }
}
```

- Every command has the setting `<command>.requires`, a list of conditions. It replaces what the plugin says, and `[]` requires nothing. The program that a whole plugin needs stays required.
- `contextKeys` adds context keys of your own: facts that you can also use in `when`. `check` is a command line that succeeds while the fact is true, within five seconds. `command` and `args` are what makes it true. Without them, the launcher can only check it, and a `hint` tells you what to do.
- A global key cannot wait for a check, so its `when` cannot use them.

A condition is [written like `when`](keys.md#a-key-for-one-list-or-in-one-app). The difference: `when` only offers a command while the condition is true, and `requires` makes it true first. Several are met one after the other.

This one starts a film on a server at home. It needs the VPN, the server and the right input of the speaker:

```json
"plex.watch.requires": ["tailscaleOn", "filmServerOn", "wiimSource == 'HDMI'"],
"contextKeys": {
    "filmServerOn": {
        "title": "Film Server",
        "check": "curl -sf -m 4 http://films.example:32400/identity",
        "hint": "start Plex on the server"
    }
}
```

- The launcher can change `tailscaleOn` and `wiimSource == 'HDMI'`, since these context keys name a command for it. It runs that command and looks every second whether the condition is true. After 30 seconds it gives up.
- That command can require something itself. With `"wiim.source.requires": ["tailscaleOn"]`, everything that needs the speaker's input switches Tailscale on too.
- `filmServerOn` has no command, so it is only checked. The same is true of any other condition, such as `!tailscaleOn`.
- A key such as `ripgrepInstalled` says whether a program is there. Without the program, the command says what it needs and comes last in the list. In a list whose commands you named, it keeps its place.
- A context key that gives no value counts as not true, also with `!`.

`plex.watch` and `wiimSource` come with the [Spoons MediaStack and WiiM](../extensions/spoons.md#load-a-spoon).
