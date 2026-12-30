// The list of requirements: whether each is met, with a pick that starts, stops or explains it.

"use strict"

const panel = require("../lib/panel.js")

const SECONDS = 3

module.exports = (cl) => {
    const { list, check, ensure, stop } = cl.requirements
    const find = (name) => list().find((each) => each.name === name)
    const stops = (each) => Boolean(each?.met && each.canStop)

    const state = ({ met, starting, program }) => {
        if (starting) return "Starting…"
        if (met === undefined) return "…"
        return `${met ? "" : "Not "}${program ? "installed" : "ready"}`.replace(/^./, (letter) => letter.toUpperCase())
    }

    const parts = panel(cl, {
        name: "requirements", title: "Requirements", prefix: "requirements ", placeholder: "Pick one to start or stop it", every: SECONDS, refresh: check,
        description: "What your commands and plugins require, and whether it is there.",
        items: [
            panel.each({
                id: "toggle", entries: list, key: ({ name }) => name, label: ({ name }) => name,
                icon: ({ program }) => ({ symbol: program ? "terminal" : "powerplug" }), value: state,
                run: (each) => stops(each) ? stop(each.name) : each.met ? undefined : ensure([each.name]),
            }),
        ],
    })

    return {
        name: "requirements", displayName: "Requirements",
        description: "Lists what your commands and plugins require, such as a program, a VPN or a server, and starts or stops it.",
        commands: [
            ...parts.commands.map((command) => ({ ...command, confirm: ({ entry }) => stops(find(entry)) ? `Stop ${entry}?` : null })),
            {
                id: "requirements.ensure", title: "Start Requirement…", category: "Requirements", icon: { symbol: "powerplug" }, when: "requirementsToStart",
                args: { name: { placeholder: "What to start", options: () => list().filter((each) => each.canStart).map(({ name }) => ({ label: name, value: name })) } },
                // With a code, so that runCommands stops when it is not met.
                run: async ({ name }) => ({ code: await ensure([name]) ? 0 : 1 }),
            },
        ],
        sources: parts.sources,
        pickers: parts.pickers,
        context: { requirementsToStart: () => list().some((each) => each.canStart) },
    }
}
