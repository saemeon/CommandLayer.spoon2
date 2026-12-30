// Speak instead of typing: the launcher opens with macOS's dictation on, and its own search finds what
// was said. When that is clearly one command or app, it runs after a short pause.

"use strict"

// The search field takes dictation a moment after the launcher opens, and macOS needs another to begin.
const EVERY = 0.1
const TRIES = 20
const LOOK_EVERY = 0.3
const BEGINS_WITHIN = 4

const words = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? []
// Said before the name of an app.
const OPEN = new Set(["open", "launch", "start", "offne", "starte"])

/**
 * The one row that was clearly meant: the only one with this name, or the only one with all these words.
 * @param {string} text What was said
 * @param {{ label: string }[]} rows
 * @returns {any} The row, or null when none or several fit
 */
function clearMatch(text, rows) {
    const find = (said) => {
        if (!said.length) return null
        const names = rows.map((row) => ({ row, name: words(row.label), title: words(row.label.replace(/^[^:]*: /, "")) }))
        const same = names.filter(({ name, title }) => [name, title].some((each) => each.join(" ") === said.join(" ")))
        const fit = same.length ? same : names.filter(({ name }) => said.every((word) => name.includes(word)))
        return fit.length === 1 ? fit[0].row : fit.length ? null : undefined
    }
    const said = words(text)
    return find(said) ?? (find(said) === undefined && OPEN.has(said[0]) ? find(said.slice(1)) : null) ?? null
}

module.exports = Object.assign((cl) => {
    let round = 0

    async function run(text) {
        const rows = (await Promise.all(["commands", "apps"].map((source) => cl.getRows(source)))).flat().filter((row) => row.command && row.command !== "voice.search")
        const row = clearMatch(text, rows)
        if (!row) return false
        await cl.executeCommand("quickOpen.hide")
        cl.alert(row.label)
        cl.executeCommand(row.command, row.args)
        return true
    }

    // Looks at what dictation writes, until it pauses on something clear.
    function watch(mine) {
        const delay = cl.setting("runDelay")
        if (!delay) return
        let [last, same, waited, tried] = ["", 0, 0, ""]
        const look = async () => {
            if (mine !== round || !cl.isOpen()) return
            const text = cl.host.voice.text()
            waited += LOOK_EVERY
            // Before it has begun there is no text either.
            if (text === null && (last || waited > BEGINS_WITHIN)) return
            same = text === last ? same + LOOK_EVERY : 0
            last = text ?? ""
            if (last && last !== tried && same >= delay) {
                tried = last
                if (await run(last)) return
            }
            cl.host.after(LOOK_EVERY, look)
        }
        cl.host.after(LOOK_EVERY, look)
    }

    async function search() {
        const mine = ++round
        await cl.executeCommand("quickOpen")
        const start = (left) => {
            if (mine !== round) return
            if (cl.host.voice.dictate()) watch(mine)
            else if (left) cl.host.after(EVERY, () => start(left - 1))
            else cl.alert("Dictation did not start. Is it on in System Settings, Keyboard?")
        }
        cl.host.after(EVERY, () => start(TRIES))
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Opens the launcher with macOS's dictation on, so you say what you look for. When that is clearly one command or app, it runs by itself. Give Search by Voice a key.",
        configuration: {
            runDelay: { type: "number", default: 1.5, minimum: 0, maximum: 10, description: "How many seconds after you stop speaking a clear match runs by itself. 0 never runs one." },
        },
        commands: [{ id: "voice.search", title: "Search by Voice", category: "Voice", keywords: ["dictation", "speech", "microphone"], icon: { symbol: "mic" }, run: search }],
        dispose: () => { round++ },
    }
}, { clearMatch })
