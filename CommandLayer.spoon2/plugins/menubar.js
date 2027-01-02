/**
 * An item in the menu bar opens the launcher, its settings and your files, shows problems and reloads. Its icon changes when one of your files has a mistake. `"menubar.enabled": false` removes the item. `menubar.commands` sets its entries: the id of a command, `{ "command", "title", "args" }`, or `"-"` for a line.
 *
 * ## For keys and plugins of your own
 *
 * - The item in the menu bar; the setting `menubar.commands` names its commands.
 */

// The launcher in the menu bar: a menu of commands, and a sign when one of the person's files has a mistake.

"use strict"

const COMMANDS = [
    { command: "quickOpen", title: "Open Launcher" },
    "-",
    "settingswindow.open",
    "workbench.openSettings",
    "workbench.openKeybindings",
    "-",
    "workbench.showProblems",
    "workbench.reload",
]
const LINE = { title: "-" }

module.exports = (cl) => {
    let disposed = false
    let shown = false

    const entryOf = (entry) => typeof entry === "string" ? { command: entry } : entry ?? {}
    const commandOf = (id) => cl.getCommands().find((command) => command.id === id)

    // A command whose plugin is off has no entry; the kernel has named one that is misspelt.
    function entries() {
        const count = cl.getProblems().length
        const problems = count ? [{ title: count === 1 ? "1 Problem in Your Files…" : `${count} Problems in Your Files…`, run: () => cl.executeCommand("workbench.showProblems") }, LINE] : []
        return [...problems, ...cl.setting("commands").flatMap((given) => {
            if (given === "-") return [LINE]
            const { command: id, title, args } = entryOf(given)
            const command = commandOf(id)
            return command ? [{ title: title ?? command.title ?? id, run: () => cl.executeCommand(id, args) }] : []
        })]
    }

    // The settings and the problems are known only after every plugin has loaded.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        const wrong = cl.getProblems().length > 0
        cl.host.menubar.show({
            symbol: wrong ? "exclamationmark.triangle" : "command",
            tooltip: wrong ? "Command Layer: a problem in your files" : "Command Layer",
            entries,
        })
        shown = true
    })

    return {
        name: "menubar", displayName: "Menu Bar", version: "0.1.0",
        description: "Puts the launcher in the menu bar, with a menu of commands you choose. Its icon changes when one of your files has a mistake.",
        categories: ["The Launcher"],
        configuration: {
            commands: {
                type: "array", default: COMMANDS,
                items: { type: ["string", "object"], format: "command", lines: true, additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string" }, args: { type: "object" } } },
                description: "The entries of the menu, from top to bottom. In the file, each is a command's id, { command, title, args }, or \"-\" for a line.",
            },
        },
        dispose() {
            disposed = true
            if (shown) cl.host.menubar.hide()
        },
    }
}
