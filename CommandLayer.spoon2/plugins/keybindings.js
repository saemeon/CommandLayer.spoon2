// Keyboard Shortcuts: every keybinding in effect, as VS Code's editor of that name lists
// them. It only reads; a pick opens keybindings.json, where they are changed.

"use strict"

const { symbols } = require("../lib/chord.js")

module.exports = (cl) => {
    function row(entry, command) {
        const title = command?.title?.replace("${query}", "…")
        const details = [
            symbols(entry.chord),
            // Every key that opens a picker runs quickOpen; its arguments tell them apart.
            entry.args !== undefined && JSON.stringify(entry.args),
            entry.global && "in every app",
            entry.when && `when ${entry.when}`,
            !command && "no such command",
            entry.source,
        ]
        return {
            kind: "keybinding",
            // The same chord can be bound several times, so the whole entry says which one it is.
            id: JSON.stringify([entry.chord, entry.command, entry.args, entry.when, entry.global, entry.source]),
            label: !title ? entry.command : command.category ? `${command.category}: ${title}` : title,
            description: details.filter(Boolean).join(" · "),
            // The key as it is written too: the chord has its modifiers in one fixed order.
            keywords: [...new Set([entry.chord, entry.key, entry.command])],
            icon: command?.icon ?? { symbol: "keyboard" },
            command: "workbench.openKeybindings",
        }
    }

    return {
        name: "keybindings", displayName: "Keyboard Shortcuts",
        description: "Lists every key of the launcher and what it runs.",
        sources: {
            keybindings: {
                mode: "list",
                rows: () => {
                    const commands = new Map(cl.getCommands().map((command) => [command.id, command]))
                    return cl.getKeybindings().map((entry) => row(entry, commands.get(entry.command)))
                },
            },
        },
        pickers: [{
            name: "keybindings", description: "Every key of the launcher and what it runs.", title: "Keyboard Shortcuts", prefix: "keybindings ", placeholder: "Search keyboard shortcuts",
            sources: ["keybindings"], order: "given", empty: "No matching keybindings",
        }],
    }
}
