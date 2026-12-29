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

    // A command whose plugin is off has no entry; checkSetting has named one that is misspelt.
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

    // A shipped entry may name what the person switched off; only their own list is their mistake.
    function checkSetting() {
        if (!cl.getConfiguration().find((entry) => entry.key === "menubar.commands")?.modified) return
        for (const [index, given] of cl.setting("commands").entries()) {
            const id = entryOf(given).command
            if (given !== "-" && !commandOf(id)) cl.problem(`menubar.commands, entry ${index + 1}: there is no command "${id}"`)
        }
    }

    // The settings and the problems are known only after every plugin has loaded.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        checkSetting()
        const wrong = cl.getProblems().length > 0
        cl.host.menubar.show({
            symbol: wrong ? "exclamationmark.triangle" : "command",
            tooltip: wrong ? "Command Layer: a problem in your files" : "Command Layer",
            entries,
        })
        shown = true
    })

    return {
        name: "menubar", displayName: "Menu Bar",
        description: "Puts the launcher in the menu bar, with a menu of commands you can choose. Its sign changes when one of your files has a mistake.",
        configuration: {
            commands: {
                type: "array", default: COMMANDS,
                description: "The menu's entries: a command's id, { command, title, args }, or \"-\" for a line.",
            },
        },
        dispose() {
            disposed = true
            if (shown) cl.host.menubar.hide()
        },
    }
}
