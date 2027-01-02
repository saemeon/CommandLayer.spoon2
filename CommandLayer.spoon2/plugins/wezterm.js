/**
 * ```launcher
 * # An open pane of WezTerm is found by its title or its folder
 * type website
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `weztermPane`.
 * - `wezterm.focusPane` with `{ pane }` (an item or its number), `wezterm.focusTerminal` with `{ terminals }` (device paths such as `/dev/ttys003`), which answers whether a pane has one; no rows and no process while WezTerm is not running.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// WezTerm's panes, each focused when picked.

"use strict"

const { shortPath } = require("../lib/paths.js")

const BUNDLE = "com.github.wez.wezterm"
const PATHS = ["/opt/homebrew/bin/wezterm", "/usr/local/bin/wezterm", "/Applications/WezTerm.app/Contents/MacOS/wezterm"]
// Without the flag `wezterm cli` starts a background server when it reaches no window.
const CLI = ["cli", "--no-auto-start"]
// A program can change its title all the time, so a redraw must not lead to the next read.
const FRESH_MS = 3000

function folderOf(cwd) {
    if (typeof cwd !== "string") return ""
    const path = cwd.replace(/^file:\/\/[^/]*/, "")
    try {
        return decodeURIComponent(path)
    } catch {
        return path
    }
}

/**
 * Reads what `wezterm cli list --format json` prints.
 * @param {string} stdout
 * @returns {{ pane: number, title: string, folder: string, terminal?: string }[] | null} Null when it is not a list
 */
function parsePanes(stdout) {
    let list
    try {
        list = JSON.parse(stdout)
    } catch {
        return null
    }
    if (!Array.isArray(list)) return null
    return list.filter((entry) => Number.isInteger(entry?.pane_id))
        .map((entry) => ({ pane: entry.pane_id, title: entry.title || "WezTerm", folder: folderOf(entry.cwd), terminal: entry.tty_name }))
}

function plugin(cl) {
    /** @type {{ pane: number, title: string, folder: string, terminal?: string }[]} */
    let panes = []
    let readAt = -Infinity
    let reading = false

    const program = () => PATHS.find((path) => cl.host.fs.exists(path))
    const isRunning = () => cl.host.applications.running().some((app) => app.id === BUNDLE)
    const short = (path) => shortPath(path, cl.host.home)

    // The panes of the last read are shown at once; a read lands late and redraws.
    async function read(bin) {
        if (reading || cl.host.now() - readAt < FRESH_MS) return
        reading = true
        readAt = cl.host.now()
        const result = await cl.exec(bin, [...CLI, "list", "--format", "json"])
        reading = false
        const now = result.code === 0 ? parsePanes(result.stdout) : null
        if (!now || JSON.stringify(now) === JSON.stringify(panes)) return
        panes = now
        cl.invalidate("wezterm.panes")
    }

    function rows() {
        const bin = isRunning() && program()
        if (!bin) {
            panes = []
            readAt = -Infinity
            return []
        }
        read(bin)
        return panes.map(({ pane, title, folder }) => ({
            kind: "weztermPane", id: String(pane), pane, label: title,
            description: ["WezTerm pane", short(folder)].filter(Boolean).join(" · "),
            keywords: [short(folder)].filter(Boolean), icon: { app: BUNDLE }, command: "wezterm.focusPane",
        }))
    }

    // `pane` is a row, or the pane's number from a keybinding.
    async function focusPane({ pane }) {
        const bin = program()
        if (!bin) { cl.alert("WezTerm is not installed"); return }
        const result = await cl.exec(bin, [...CLI, "activate-pane", "--pane-id", String(pane?.pane ?? pane)])
        if (result.code !== 0) {
            readAt = -Infinity
            cl.alert("WezTerm: that pane is gone")
            return
        }
        // `activate-pane` does not bring the app to the front.
        await cl.host.applications.launchOrFocus(BUNDLE)
    }

    // For another plugin that knows in which terminal its program runs: `terminals` are device
    // paths such as /dev/ttys003. Answers whether a pane has one, and is quiet when none does.
    async function focusTerminal({ terminals }) {
        const bin = isRunning() && program()
        if (!bin) return false
        const result = await cl.exec(bin, [...CLI, "list", "--format", "json"])
        const pane = (result.code === 0 && parsePanes(result.stdout) || []).find(({ terminal }) => terminals.includes(terminal))
        if (!pane) return false
        await focusPane({ pane })
        return true
    }

    return {
        name: "wezterm", displayName: "WezTerm", version: "0.1.1",
        description: "Lists the open panes of the terminal app WezTerm and goes to the one you pick. Asks WezTerm's command line tool.",
        categories: ["Developer Tools"],
        links: { WezTerm: "https://wezterm.org" },
        requires: ["weztermInstalled"],
        context: { weztermInstalled: { title: "WezTerm", instant: true, get: () => Boolean(program()), hint: "brew install --cask wezterm" } },
        commands: [{
            id: "wezterm.focusPane", title: "Focus Pane", category: "WezTerm", icon: { symbol: "terminal" }, palette: false,
            args: { pane: { kind: "weztermPane", pick: "wezterm.panes", placeholder: "Which pane", empty: "No panes" } },
            run: focusPane,
        }, { id: "wezterm.focusTerminal", run: focusTerminal }],
        sources: {
            "wezterm.panes": { mode: "list", kinds: ["weztermPane"], pickers: ["root", "recent"], rows },
        },
    }
}

module.exports = Object.assign(plugin, { parsePanes })
