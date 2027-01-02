/**
 * ## Start a Focus
 *
 * ```launcher
 * # A Focus is started with a shortcut of your own
 * type start focus
 * press return
 * press down
 * ```
 *
 * macOS lets no other program switch a Focus, but a shortcut of yours in Apple's **Shortcuts** can. `Start Focus…` runs it, and tells it when the Focus ends. Make one shortcut for each Focus:
 *
 * 1. Open Shortcuts and press `+`. Name the shortcut `Focus` and a word of yours, such as `Focus Work`.
 * 2. Add the action **Set Focus**. Choose the Focus, and change it from Off to **On**.
 * 3. Change "until Turned Off" to until **Time**. Control-click the time, and choose Insert Variable, then **Shortcut Input**.
 * 4. Run it once with `Start Focus…`, and allow what macOS asks.
 *
 * `Start Focus…` lists the shortcuts whose names start with `Focus`, and asks for how long: `45` is minutes, and `2h`, `1h 30m` and `1:30` work too. A key can name both:
 *
 * ```json
 * { "key": "ctrl+alt+w", "global": true, "command": "shortcuts.startFocus", "args": { "focus": "Work", "length": 60 } }
 * ```
 *
 * To end a Focus early, make a shortcut "End Focus Work" with the action Set Focus and **Off**. It needs no input. A shortcut that keeps a Focus on until you switch it off needs none either. Every shortcut is in the first list under its name. To give one a key, press `cmd+k` on it and pick `Set Keybinding…`.
 *
 * By voice, say "start focus", then pick. To say the name of a shortcut, such as "shortcut end focus work", add `"shortcut": "shortcuts"` to `voice.lists`, beside [the words that are there](voice.md).
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `shortcut`.
 * - `shortcuts.run` with `{ shortcut }` (a name or a row), `shortcuts.startFocus` with `{ focus, length }` (a shortcut named `Focus …`, which gets the end as text on its input, such as `2027-01-31 09:05`), the source `shortcuts.focuses`.
 */

// The shortcuts of the macOS Shortcuts app, listed and run by its command line tool. Some start a Focus.

"use strict"

const SHORTCUTS = "/usr/bin/shortcuts"

/**
 * Reads the lines `shortcuts list` prints: one name each, spaces kept as they are.
 * @param {string} stdout
 * @returns {string[]}
 */
const parseShortcuts = (stdout) => stdout.split(/\r?\n/).filter((line) => line !== "")

// macOS has no call for its Focus, only the action Set Focus in a shortcut of the person's. One whose
// name starts so is offered by Start Focus, and gets the time at which the Focus ends.
const FOCUS = /^focus\s+(?=\S)/i
const MOST_MINUTES = 24 * 60

/**
 * Reads for how long: minutes, or hours as in `2h`, `1.5 hours`, `1h 30m` and `1:30`.
 * @param {string | number} text
 * @returns {number | null} Whole minutes, up to a day
 */
function parseLength(text) {
    const said = String(text).trim().toLowerCase().replace(",", ".")
    const [, clockHours, clockMinutes] = /^(\d{1,2}):([0-5]\d)$/.exec(said) ?? []
    const [, hours, minutes] = /^(?:(\d+(?:\.\d+)?) ?h(?:ours?|rs?)?)? ?(?:(\d+) ?(?:m(?:in(?:ute)?s?)?)?)?$/.exec(said) ?? []
    const all = clockHours ? Number(clockHours) * 60 + Number(clockMinutes) : Math.round(Number(hours ?? 0) * 60) + Number(minutes ?? 0)
    return all >= 1 && all <= MOST_MINUTES ? all : null
}

/**
 * Writes a time as Shortcuts reads it in every language, with its day, as a Focus can end after midnight.
 * @param {number} time In milliseconds; a part of a minute counts as a whole one
 * @returns {string} Such as `2027-01-31 09:05`, in local time
 */
function endText(time) {
    const at = new Date(Math.ceil(time / 60_000) * 60_000)
    const two = (number) => String(number).padStart(2, "0")
    return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}`
}

const NO_LENGTH = "Type minutes or hours, such as 45 or 1h 30m, up to 24 hours"

function plugin(cl) {
    /** @type {string[] | null} */
    let names = null
    let reading = null

    // Asks the tool. The list is kept, shown at once on the next open, and read again behind it.
    function read() {
        reading ??= (async () => {
            const result = await cl.exec(SHORTCUTS, ["list"])
            reading = null
            if (result.code !== 0) {
                cl.log("error", `list: ${result.stderr}`)
                return names ?? []
            }
            const listed = parseShortcuts(result.stdout)
            const changed = names !== null && JSON.stringify(listed) !== JSON.stringify(names)
            names = listed
            if (changed) cl.invalidate()
            return listed
        })()
        return reading
    }

    const build = (listed) => listed.map((name) => ({
        kind: "shortcut", id: name, label: name, description: "Shortcut",
        icon: { app: "com.apple.shortcuts" }, command: "shortcuts.run", args: { shortcut: { kind: "shortcut", id: name, label: name } },
    }))

    function rows() {
        const reread = read()
        return names === null ? reread.then(build) : build(names)
    }

    /** @param {{ shortcut: string | { id: string } }} values A name, as a keybinding gives it, or a row */
    async function run({ shortcut }) {
        const name = typeof shortcut === "string" ? shortcut : shortcut.id
        const result = await cl.exec(SHORTCUTS, ["run", name])
        if (result.code === 0) return
        cl.alert(`Shortcut failed: ${name}`)
        cl.log("error", `run ${name}: ${result.stderr}`)
    }

    const focusRows = async () => (await read()).filter((name) => FOCUS.test(name)).map((name) => ({
        key: `focus:${name}`, label: name.replace(FOCUS, ""), description: name, icon: { symbol: "moon" }, value: name,
    }))

    /** @param {{ focus: string, length: string | number }} values The shortcut's name, with or without "Focus" */
    async function startFocus({ focus, length }) {
        const minutes = parseLength(length)
        if (minutes === null) { cl.alert(NO_LENGTH); return }
        const name = FOCUS.test(focus) ? focus : `Focus ${focus}`
        const result = await cl.exec(SHORTCUTS, ["run", name], { input: endText(cl.host.now() + minutes * 60_000) })
        if (result.code === 0) return
        cl.log("error", `run ${name}: ${result.stderr}`)
        const isThere = (await read()).some((each) => each.toLowerCase() === name.toLowerCase())
        cl.alert(isThere ? `Shortcut failed: ${name}` : `There is no shortcut "${name}". Make it in Apple's Shortcuts with the action Set Focus`)
    }

    return {
        name: "shortcuts", displayName: "Shortcuts", version: "0.1.0",
        description: "Lists the shortcuts of Apple's Shortcuts app and runs the one you pick. Starts a Focus of macOS for a time, through a shortcut that you make and whose name starts with Focus, such as Focus Work.",
        categories: ["Your Own Entries"],
        links: { Shortcuts: "https://support.apple.com/guide/shortcuts-mac/welcome/mac" },
        commands: [{
            id: "shortcuts.run", title: "Run", category: "Shortcuts", icon: { symbol: "play" },
            args: { shortcut: { kind: "shortcut", placeholder: "Run which shortcut?", empty: "No shortcuts" } }, run,
        }, {
            id: "shortcuts.startFocus", title: "Start Focus…", description: "Runs your shortcut for a Focus, for as long as you say.", category: "Shortcuts", keywords: ["do not disturb", "concentrate", "silence"], icon: { symbol: "moon" },
            args: {
                focus: { pick: "shortcuts.focuses", placeholder: "Which Focus", empty: "Make a shortcut named “Focus Work” first, with the action Set Focus" },
                length: { text: true, placeholder: "For how long, such as 45 or 1h 30m", validate: (text) => parseLength(text) === null ? NO_LENGTH : null },
            },
            run: startFocus,
        }],
        sources: {
            "shortcuts.focuses": { mode: "list", rows: focusRows },
            shortcuts: { mode: "list", kinds: ["shortcut"], pickers: ["root", "shortcuts"], rows },
        },
        pickers: [{ name: "shortcuts", description: "The shortcuts of Apple's Shortcuts app.", title: "Shortcuts", placeholder: "Run a shortcut", empty: "No shortcuts" }],
    }
}

module.exports = Object.assign(plugin, { parseShortcuts, parseLength, endText })
