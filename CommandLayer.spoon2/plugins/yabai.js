/**
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `yabaiSpace`.
 * - `yabai.focusSpace` with `{ space }` (an item, a number or a label); no rows without its socket.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// yabai's spaces, each focused when picked.

"use strict"

const { firstLine } = require("../lib/failed.js")

// A redraw must not lead to the next read.
const FRESH_MS = 3000

/**
 * Reads what `yabai -m query --spaces` prints, in the order of the spaces.
 * @param {string} stdout
 * @returns {{ index: number, label: string, display: number, focused: boolean }[] | null} Null when it is not a list
 */
function parseSpaces(stdout) {
    let list
    try {
        list = JSON.parse(stdout)
    } catch {
        return null
    }
    if (!Array.isArray(list)) return null
    return list.filter((entry) => Number.isInteger(entry?.index))
        .map((entry) => ({ index: entry.index, label: entry.label || "", display: entry.display, focused: entry["has-focus"] === true }))
        .sort((a, b) => a.index - b.index)
}

function plugin(cl) {
    /** @type {{ index: number, label: string, display: number, focused: boolean }[]} */
    let spaces = []
    let readAt = -Infinity
    let reading = false
    /** @type {number | null} The date of the socket that nothing answered on */
    let deadSocket = null

    // yabai makes this socket anew when it starts, and leaves it behind when it ends. So no
    // socket means not running, and one that did not answer is not asked again until it is new.
    const socketDate = () => cl.host.fs.modified(`/tmp/yabai_${cl.host.env("USER")}.socket`)

    function show(now) {
        if (JSON.stringify(now) === JSON.stringify(spaces)) return
        spaces = now
        cl.invalidate("yabai.spaces")
    }

    // The spaces of the last read are shown at once; a read lands late and redraws.
    async function read(socket) {
        if (reading || cl.host.now() - readAt < FRESH_MS) return
        reading = true
        readAt = cl.host.now()
        const result = await cl.exec("yabai", ["-m", "query", "--spaces"])
        reading = false
        // env, which finds yabai on the PATH, ends with 127 when there is none.
        if (result.code === 127 || (result.code !== 0 && /failed to connect to socket/.test(result.stderr))) {
            deadSocket = socket
            show([])
            return
        }
        const now = result.code === 0 ? parseSpaces(result.stdout) : null
        if (now) show(now)
    }

    function rows() {
        const socket = socketDate()
        if (!socket || socket === deadSocket) {
            spaces = []
            readAt = -Infinity
            return []
        }
        read(socket)
        return spaces.map(({ index, label, display, focused }) => ({
            kind: "yabaiSpace", id: String(index), space: index, label: label ? `Space ${index}: ${label}` : `Space ${index}`,
            description: ["yabai space", display && `display ${display}`, focused && "in front"].filter(Boolean).join(" · "),
            icon: { symbol: "macwindow" }, command: "yabai.focusSpace",
        }))
    }

    // `space` is a row, or the space's number or label from a keybinding.
    async function focusSpace({ space }) {
        const result = await cl.exec("yabai", ["-m", "space", "--focus", String(space?.space ?? space)])
        // Which space is in front has changed.
        readAt = -Infinity
        if (result.code === 127) cl.alert("yabai is not installed")
        else if (result.code !== 0) cl.alert(`yabai: ${firstLine(result.stderr) || "could not focus that space"}`)
    }

    return {
        name: "yabai", displayName: "yabai", version: "0.1.1",
        description: "Lists the spaces of the window manager yabai and goes to the one you pick. yabai gives the list and does the switch.",
        categories: ["Apps and Windows"],
        links: { yabai: "https://github.com/asmvik/yabai" },
        requires: ["yabaiInstalled"],
        context: { yabaiInstalled: { title: "yabai", instant: true, get: () => cl.host.hasProgram("yabai"), hint: "see github.com/asmvik/yabai" } },
        commands: [{
            id: "yabai.focusSpace", title: "Focus Space", description: "Goes to the space.", category: "yabai", icon: { symbol: "macwindow" }, palette: false,
            args: { space: { kind: "yabaiSpace", pick: "yabai.spaces", placeholder: "Which space", empty: "No spaces" } },
            run: focusSpace,
        }],
        sources: {
            "yabai.spaces": { mode: "list", kinds: ["yabaiSpace"], pickers: ["root"], rows },
        },
    }
}

module.exports = Object.assign(plugin, { parseSpaces })
