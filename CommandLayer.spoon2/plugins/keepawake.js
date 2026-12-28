// Keeps the Mac awake through caffeinate, and says what else keeps it awake.

"use strict"

const panel = require("../lib/panel.js")

/**
 * The arguments caffeinate takes.
 * @param {number | null} minutes How long; null for until it is stopped
 * @param {boolean} display Whether the display stays awake too
 * @returns {string[]}
 */
function caffeinateArgs(minutes, display) {
    const args = [display ? "-di" : "-i"]
    if (typeof minutes === "number" && minutes > 0) args.push("-t", String(Math.floor(minutes * 60)))
    return args
}

/**
 * Reads the names of what holds the Mac awake from `pmset -g assertions`.
 * @param {string} text
 * @returns {string[]} Each as `name (kind)`, once
 */
function parseHolders(text) {
    const names = []
    for (const line of text.split("\n")) {
        const found = /pid \d+\(([^)]+)\):.*?(Prevent\w+)/.exec(line)
        if (found && !names.some((name) => name.startsWith(`${found[1]} (`))) names.push(`${found[1]} (${found[2]})`)
    }
    return names
}

const duration = (minutes) => minutes >= 60 && minutes % 60 === 0
    ? `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}` : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`

function plugin(cl) {
    /** @type {{ controller: AbortController, until: number | null } | null} The caffeinate that runs */
    let running = null

    function stop() {
        const was = running
        running = null
        cl.setContext("keepAwake", false)
        was?.controller.abort()
    }

    function start(minutes) {
        stop()
        const mine = { controller: new AbortController(), until: minutes ? cl.host.now() + minutes * 60_000 : null }
        running = mine
        cl.setContext("keepAwake", true)
        // caffeinate runs until its time is over or it is stopped.
        cl.exec("/usr/bin/caffeinate", caffeinateArgs(minutes, cl.setting("display")), { signal: mine.controller.signal }).then(() => {
            if (running !== mine) return
            running = null
            cl.setContext("keepAwake", false)
            parts.changed()
        })
    }

    // The minutes left, rounded up; 0 when off or when there is no end.
    const minutesLeft = () => running?.until ? Math.max(0, Math.ceil((running.until - cl.host.now()) / 60_000)) : 0
    const state = () => !running ? "Off" : running.until ? `${duration(minutesLeft())} left` : "Until you turn it off"

    const parts = panel(cl, {
        name: "keepawake", title: "Keep Awake", prefix: "awake ", root: true,
        items: [
            panel.toggle({ id: "toggle", label: "Keep Awake", get: () => running !== null, set: (on) => on ? start(null) : stop() }),
            panel.group("Timer", [
                panel.status({ id: "state", label: "Now", get: state }),
                panel.choice({
                    id: "for", label: "Keep Awake For…", get: minutesLeft, set: (minutes) => start(Number(minutes)),
                    options: () => cl.setting("durations").filter((minutes) => typeof minutes === "number" && minutes > 0),
                    format: (minutes) => minutes ? duration(minutes) : "No timer",
                }),
                panel.stepper({
                    id: "minutes", label: "Minutes", step: 15, min: 0, get: minutesLeft,
                    set: (minutes) => minutes > 0 ? start(minutes) : stop(), format: (minutes) => minutes ? duration(minutes) : "No timer",
                }),
            ]),
        ],
    })

    async function holders() {
        const result = await cl.exec("/usr/bin/pmset", ["-g", "assertions"])
        const names = result.code === 0 ? parseHolders(result.stdout) : []
        cl.alert(names.length ? `Kept awake by ${names.join(", ")}` : "Nothing is keeping it awake")
    }

    return {
        name: "keepawake",
        configuration: {
            durations: { type: "array", default: [15, 60, 120], description: "The minutes Keep Awake For… offers." },
            display: { type: "boolean", default: true, description: "Keep the display awake too, not only the machine." },
        },
        commands: [
            ...parts.commands,
            { id: "keepawake.on", title: "Keep Awake", category: "Keep Awake", icon: { symbol: "cup.and.saucer.fill" }, when: "!keepAwake", run: () => { start(null); cl.alert("Keeping awake") } },
            { id: "keepawake.off", title: "Allow Sleep", category: "Keep Awake", icon: { symbol: "moon.zzz" }, when: "keepAwake", run: () => { stop(); cl.alert("Sleep allowed again") } },
            { id: "keepawake.holders", title: "What Is Keeping It Awake", category: "Keep Awake", icon: { symbol: "questionmark.circle" }, run: holders },
        ],
        sources: parts.sources,
        pickers: parts.pickers,
        dispose: stop,
    }
}

module.exports = Object.assign(plugin, { caffeinateArgs, parseHolders })
