/**
 * **States** lists what can be switched on or set, such as Tailscale or the source of a WiiM speaker, and how it is now. A pick changes it, or asks for the value. The same list has the programs that the plugins need, and whether each is there.
 *
 * ```launcher
 * # What commands need, and how it is now
 * type states
 * press return
 * ```
 *
 * A command can require a state: "Watch" can need Tailscale on and the speaker on HDMI. The launcher then sees to that first. When it does not work, the command does not run and you are told why. You say which command requires what in the [settings](../configure/entries.md#what-a-command-requires).
 *
 * ## For keys and plugins of your own
 *
 * - A panel over `cl.getStates()`.
 */

// The context keys that say how to change what they report, such as a VPN or a speaker's source, or
// what the person can do, such as install a program.

"use strict"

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

    const panel = {
        title: "States", placeholder: "Pick one to change it", every: SECONDS,
        description: "What can be switched on or set before a command runs, and how it is now, then the programs and other things that commands need.",
        refresh: async () => { await cl.readStates(); isRead = true },
        items: [
            {
                type: "each", id: "change", entries: list, key: ({ key }) => key, label: ({ title }) => title, icon: { symbol: "switch.2" }, value: text,
                // A command that takes a value is the row's own, and asks for it.
                command: ({ command, args }) => cl.getCommands().find(({ id }) => id === command)?.args?.value ? { command, args } : undefined,
                run: ({ key, title, value, command }) => value === true ? cl.alert(`${title} is ${command ? "on" : "ready"}`) : cl.ensure([key]),
            },
        ],
    }

    return {
        name: "states", displayName: "States", version: "0.1.0",
        description: "Shows what is on or off on this Mac as far as commands need it, such as a VPN or the source of a speaker, and switches it. Also shows which programs are there.",
        categories: ["The Launcher"],
        panel,
    }
}
