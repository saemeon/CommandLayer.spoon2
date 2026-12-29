// The shortcuts of the macOS Shortcuts app, listed and run by its command line tool.

"use strict"

const SHORTCUTS = "/usr/bin/shortcuts"

/**
 * Reads the lines `shortcuts list` prints: one name each, spaces kept as they are.
 * @param {string} stdout
 * @returns {string[]}
 */
const parseShortcuts = (stdout) => stdout.split(/\r?\n/).filter((line) => line !== "")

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
            if (changed) cl.invalidate("shortcuts")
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

    return {
        name: "shortcuts", displayName: "Shortcuts",
        description: "Lists the shortcuts of Apple's Shortcuts app and runs the one you pick. Uses Apple's command line tool shortcuts.",
        links: { Shortcuts: "https://support.apple.com/guide/shortcuts-mac/welcome/mac" },
        commands: [{
            id: "shortcuts.run", title: "Run", category: "Shortcuts", icon: { symbol: "play" },
            args: { shortcut: { kind: "shortcut", placeholder: "Run which shortcut?", empty: "No shortcuts" } }, run,
        }],
        sources: { shortcuts: { mode: "list", kinds: ["shortcut"], pickers: ["root", "shortcuts"], rows } },
        pickers: [{ name: "shortcuts", description: "The shortcuts of Apple's Shortcuts app.", title: "Shortcuts", prefix: "shortcuts ", placeholder: "Run a shortcut", empty: "No shortcuts" }],
    }
}

module.exports = Object.assign(plugin, { parseShortcuts })
