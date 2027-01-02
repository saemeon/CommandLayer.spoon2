/**
 * ## Changelog
 *
 * - 0.2.2 (2027-01-02): Types nothing with a control character into Terminal, as what follows one could run.
 * - 0.2.1 (2027-01-02): When macOS does not allow it, the launcher offers to open the right page of System Settings.
 * - 0.2.0 (2027-01-02): A command that could not start says so to the command that ran it.
 *
 * ## For keys and plugins of your own
 *
 * - `terminal.open` with `{ target }`, `terminal.run` with `{ cmd, target, keepOpen, title }`; without `target` the home folder; a `cmd` list whose program the login shell does not find gives an alert and no window.
 */

// Opens a folder, or runs a command line in a folder, in the terminal the setting names.

"use strict"

const { sayRefused, NOT_ALLOWED } = require("../lib/access.js")
// Single quotes take everything as it is but a single quote, which closes, is written
// escaped, and opens again.
const quote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

// Inside an AppleScript string only a backslash and a double quote are special.
const appleScriptString = (text) => `"${String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

// What a command gives back that did not start.
const FAILED = { code: 1 }

const AUTOMATION = "macOS does not let Hammerspoon 2 control Terminal"

const withCommand = (args, shell, line, separator) => [...args, ...separator, shell, "-lc", line]

// Terminal.app is reached through `open` and its own scripting, the others through their
// programs. `open` gives the arguments that open a folder; a command line is `shell -lc line`
// after them. `notRunning` gives the arguments for /usr/bin/open while that app is not running.
const TERMINALS = {
    terminal: { title: "Terminal" },
    wezterm: {
        title: "WezTerm", bundle: "com.github.wez.wezterm", separator: ["--"],
        paths: ["/opt/homebrew/bin/wezterm", "/usr/local/bin/wezterm", "/Applications/WezTerm.app/Contents/MacOS/wezterm"],
        open: (dir, newWindow) => ["cli", "spawn", ...(newWindow ? ["--new-window"] : []), "--cwd", dir],
        // `cli spawn` reaches the running app through its socket and fails without one.
        notRunning: (dir) => ["-na", "WezTerm", "--args", "start", "--cwd", dir],
    },
    kitty: {
        title: "kitty", separator: [],
        paths: ["/opt/homebrew/bin/kitty", "/usr/local/bin/kitty", "/Applications/kitty.app/Contents/MacOS/kitty"],
        open: (dir) => ["--directory", dir],
    },
    alacritty: {
        title: "Alacritty", separator: ["-e"],
        paths: ["/opt/homebrew/bin/alacritty", "/usr/local/bin/alacritty", "/Applications/Alacritty.app/Contents/MacOS/alacritty"],
        open: (dir) => ["--working-directory", dir],
    },
}

/**
 * Writes a command as one shell line: a list has every word quoted, a text is taken as it is.
 * @param {string[] | string} cmd
 * @returns {string}
 */
// All but a new line and a tab, which a script of several lines has.
const CONTROL = /[^\P{Cc}\n\t]/u
const commandLine = (cmd) => Array.isArray(cmd) ? cmd.map(quote).join(" ") : typeof cmd === "string" ? cmd : ""

function plugin(cl) {
    /**
     * The terminal the setting names and its program. Never another in its place.
     * @returns {{ terminal: any, bin?: string } | null}
     */
    function chosen() {
        const terminal = TERMINALS[cl.setting("application")]
        if (!terminal.paths) return { terminal }
        const bin = terminal.paths.find((candidate) => cl.host.fs.exists(candidate))
        if (!bin) { cl.alert(`${terminal.title} is not installed`); return null }
        return { terminal, bin }
    }

    const folder = (target) => {
        const dir = typeof target === "object" && target ? target.path : target
        return typeof dir === "string" && dir !== "" ? cl.host.expand(dir) : cl.host.home
    }

    const shell = () => cl.setting("shell") || cl.host.env("SHELL") || "/bin/zsh"

    async function report(what, started) {
        const result = await started
        if (result.code !== 0) {
            cl.alert(`Failed: ${what}`)
            cl.log("error", `${what}: ${result.stderr}`)
        }
        return result
    }

    /**
     * Opens a folder in a terminal that has a program of its own.
     * @param {string} what
     * @param {{ terminal: any, bin?: string }} found
     * @param {string} dir
     * @param {boolean} [newWindow]
     * @param {(args: string[]) => string[]} [more] Adds the command line after the arguments
     */
    async function inTerminal(what, { terminal, bin }, dir, newWindow, more = (args) => args) {
        const running = terminal.bundle && cl.host.applications.running().some((app) => app.id === terminal.bundle)
        if (terminal.notRunning && !running) return report(what, cl.exec("/usr/bin/open", more(terminal.notRunning(dir))))
        const result = await report(what, cl.exec(bin, more(terminal.open(dir, newWindow))))
        // `cli spawn` adds a window without bringing the app to the front.
        if (result.code === 0 && terminal.bundle) await cl.host.applications.launchOrFocus(terminal.bundle)
        return result
    }

    function open({ target, newWindow }) {
        const found = chosen()
        if (!found) return
        const dir = folder(target)
        if (!found.bin) return report("Open in Terminal", cl.exec("/usr/bin/open", ["-a", "Terminal", dir]))
        return inTerminal(`Open in ${found.terminal.title}`, found, dir, newWindow)
    }

    // The window stays open on a login shell when the command ends, unless `keepOpen` is false.
    async function run({ cmd, target, title, keepOpen, newWindow }) {
        const what = title ?? "Run in terminal"
        let line = commandLine(cmd)
        if (line === "") { cl.alert(`Failed: ${what}`); return FAILED }
        const found = chosen()
        if (!found) return FAILED
        // A window that closes at once says nothing. The login shell is asked, since its PATH
        // is the one the command gets. A text can be anything the shell reads, so only a
        // list names its program.
        if (Array.isArray(cmd)) {
            const there = await cl.exec(shell(), ["-lc", `command -v ${quote(cmd[0])}`])
            if (there.code !== 0) { cl.alert(`${cmd[0]} is not installed`); return FAILED }
        }
        const dir = folder(target)
        if (!found.bin) {
            // Terminal gets it as keys: a control character would end the line or the quotes, and run the rest.
            if (CONTROL.test(line + dir)) { cl.alert(`${what} did not run: a name or a text in it has a control character`); return FAILED }
            const typed = `cd ${quote(dir)} && ${line}${keepOpen === false ? "\nexit" : ""}`
            const script = `tell application "Terminal"\n  activate\n  do script ${appleScriptString(typed)}\nend tell`
            const result = await cl.exec("/usr/bin/osascript", ["-e", script])
            // -1743 and -1744: macOS did not let the app control Terminal.
            if (result.code !== 0 && NOT_ALLOWED.test(result.stderr)) sayRefused(cl, "automation", AUTOMATION)
            else if (result.code !== 0) cl.alert(`Failed: ${what}`)
            return result.code === 0 ? undefined : FAILED
        }
        const sh = shell()
        if (keepOpen !== false) line += `\nexec ${quote(sh)} -l`
        return inTerminal(what, found, dir, newWindow, (args) => withCommand(args, sh, line, found.terminal.separator))
    }

    return {
        name: "terminal", displayName: "Terminal", version: "0.2.2",
        description: "Opens folders and runs commands in the terminal app that you choose here: Terminal, WezTerm, kitty or Alacritty.",
        categories: ["Developer Tools"],
        permissions: { Automation: "of Terminal, when it is the terminal you choose" },
        links: { Terminal: "https://support.apple.com/guide/terminal/welcome/mac" },
        configuration: {
            application: {
                type: "string", default: "terminal", enum: Object.keys(TERMINALS), enumItemLabels: Object.values(TERMINALS).map(({ title }) => title),
                description: "The terminal a folder opens in and a command runs in.",
            },
            shell: { type: "string", default: "", description: "The shell a command runs in, as a login shell; empty for $SHELL." },
        },
        commands: [
            { id: "terminal.open", run: open },
            { id: "terminal.run", run },
        ],
    }
}

module.exports = Object.assign(plugin, { quote, appleScriptString, commandLine })
