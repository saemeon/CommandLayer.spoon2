// The context keys that say how to change what they report, such as a VPN or a speaker's source, or
// what the person can do, such as install a program.

"use strict"

const panel = require("../lib/panel.js")

const SECONDS = 3

const text = ({ value, command, isChanging, isRead }) => {
    if (isChanging) return "Changing…"
    if (value === undefined) return isRead ? "Not known" : "…"
    if (typeof value !== "boolean") return String(value)
    return command ? value ? "On" : "Off" : value ? "Ready" : "Not ready"
}

module.exports = (cl) => {
    let isRead = false
    // Two plugins can need the same app.
    const list = () => cl.getStates().filter((each, i, all) => each.command || all.findIndex(({ title }) => title === each.title) === i).map((each) => ({ ...each, isRead }))

    const parts = panel(cl, {
        name: "states", title: "States", prefix: "states ", placeholder: "Pick one to change it", every: SECONDS,
        description: "What can be switched on or set before a command runs, and how it is now, then the programs and other things that commands need.",
        refresh: async () => { await cl.readStates(); isRead = true },
        items: [
            panel.each({
                id: "change", entries: list, key: ({ key }) => key, label: ({ title }) => title, icon: { symbol: "switch.2" }, value: text,
                // A command that takes a value is the row's own, and asks for it.
                command: ({ command, args }) => cl.getCommands().find(({ id }) => id === command)?.args?.value ? { command, args } : undefined,
                run: ({ key, title, value, command }) => value === true ? cl.alert(`${title} is ${command ? "on" : "ready"}`) : cl.ensure([key]),
            }),
        ],
    })

    return {
        name: "states", displayName: "States",
        description: "Lists what can be switched on or set before a command runs, such as a VPN or a speaker's source, and changes it. Shows which programs are there.",
        commands: parts.commands, sources: parts.sources, pickers: parts.pickers,
    }
}
