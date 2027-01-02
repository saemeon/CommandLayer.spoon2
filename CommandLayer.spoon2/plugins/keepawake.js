/**
 * ```launcher
 * # The Mac stays awake for a time that you pick
 * type keep awake
 * press return
 * type for
 * press return
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `keepAwake`.
 * - `keepawake.for` with `{ value }`.
 */

// Keeps the Mac awake, and says what else keeps it awake.

"use strict"

/**
 * Reads the names of what holds the Mac awake from `pmset -g assertions`.
 * @param {string} text
 * @returns {string[]} Each as `name (kind)`, once
 */
function parseHolders(text) {
    const names = []
    for (const line of text.split("\n")) {
        const found = /pid \d+\(([^)]+)\): \[\w+\] [\d:]+ (Prevent\w+|No(?:Idle|Display)Sleep\w*)/.exec(line)
        if (found && !names.some((name) => name.startsWith(`${found[1]} (`))) names.push(`${found[1]} (${found[2]})`)
    }
    return names
}

const duration = (minutes) => minutes >= 60 && minutes % 60 === 0
    ? `${minutes / 60} ${minutes === 60 ? "hour" : "hours"}` : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`

function plugin(cl) {
    /** @type {{ until: number | null } | null} */
    let running = null
    let disposed = false

    function release() {
        if (running) cl.host.power.allow()
        running = null
        cl.setContext("keepAwake", false)
    }

    function stop() {
        release()
        cl.host.power.forget()
    }

    /** @param {number | null} until When it ends, or null for no end */
    function hold(until) {
        release()
        if (!cl.host.power.prevent(cl.setting("display"))) {
            stop()
            cl.alert("macOS refused to stay awake")
            return
        }
        const mine = { until }
        running = mine
        cl.setContext("keepAwake", true)
        cl.host.power.remember(until)
        if (until === null) return
        cl.host.after((until - cl.host.now()) / 1000, () => {
            if (running !== mine) return
            stop()
            cl.invalidate()
        })
    }

    const start = (minutes) => hold(minutes ? cl.host.now() + minutes * 60_000 : null)

    // A reload, of these settings too, loads every plugin again. The setting is known only after that.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        const kept = cl.host.power.remembered()
        if (kept && (kept.until === null || kept.until > cl.host.now())) hold(kept.until)
    })

    // The minutes left, rounded up; 0 when off or when there is no end.
    const minutesLeft = () => running?.until ? Math.max(0, Math.ceil((running.until - cl.host.now()) / 60_000)) : 0
    const state = () => !running ? "Off" : running.until ? `${duration(minutesLeft())} left` : "Until you turn it off"

    const panel = {
        description: "Whether the Mac is kept awake, for how long and by what, and the switch for it.", title: "Keep Awake", root: true,
        items: [
            { type: "toggle", id: "toggle", label: "Keep Awake", get: () => running !== null, set: (on) => on ? start(null) : stop() },
            { type: "group", label: "Timer", items: [
                { type: "status", id: "state", label: "Now", get: state },
                {
                    type: "choice", id: "for", label: "Keep Awake For…", get: minutesLeft, set: (minutes) => start(Number(minutes)),
                    options: () => cl.setting("durations").filter((minutes) => typeof minutes === "number" && minutes > 0),
                    format: (minutes) => minutes ? duration(minutes) : "No timer",
                },
                {
                    type: "stepper", id: "minutes", label: "Minutes", step: 15, min: 0, get: minutesLeft,
                    set: (minutes) => minutes > 0 ? start(minutes) : stop(), format: (minutes) => minutes ? duration(minutes) : "No timer",
                },
            ] },
        ],
    }

    async function holders() {
        const result = await cl.exec("/usr/bin/pmset", ["-g", "assertions"])
        const names = result.code === 0 ? parseHolders(result.stdout) : []
        cl.alert(names.length ? `Kept awake by ${names.join(", ")}` : "Nothing is keeping it awake")
    }

    return {
        name: "keepawake", displayName: "Keep Awake", version: "0.1.0",
        description: "Keeps the Mac awake, for a number of minutes or until you allow sleep again. Shows which other programs keep it awake.",
        categories: ["The Mac"],
        configuration: {
            durations: { type: "array", items: { type: "number", exclusiveMinimum: 0 }, default: [15, 60, 120], description: "The minutes Keep Awake For… offers." },
            display: { type: "boolean", default: true, description: "Keep the display awake too, not only the machine." },
        },
        commands: [
            { id: "keepawake.on", title: "Keep Awake", category: "Keep Awake", keywords: ["caffeine", "caffeinate"], icon: { symbol: "cup.and.saucer.fill" }, when: "!keepAwake", run: () => { start(null); if (running) cl.alert("Keeping awake") } },
            { id: "keepawake.off", title: "Allow Sleep", category: "Keep Awake", icon: { symbol: "moon.zzz" }, when: "keepAwake", run: () => { stop(); cl.alert("Sleep allowed again") } },
            { id: "keepawake.holders", title: "What Is Keeping It Awake", category: "Keep Awake", icon: { symbol: "questionmark.circle" }, run: holders },
        ],
        panel,
        dispose() {
            disposed = true
            release()
        },
    }
}

module.exports = Object.assign(plugin, { parseHolders })
