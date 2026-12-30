// Speak instead of typing: the launcher opens with macOS's dictation on, and its own search finds what
// was said. When that is clearly one command or app, it runs after a short pause.

"use strict"

// The search field takes dictation a moment after the launcher opens, and macOS needs another to begin.
const EVERY = 0.1
const TRIES = 20
const LOOK_EVERY = 0.3
const BEGINS_WITHIN = 4

const words = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? []
// Said before or after the name of an app, in English and German.
const OPEN = new Set(["open", "launch", "start", "offne", "offnen", "starte", "starten"])

/**
 * The one row that was clearly meant: the only one with this name, or the only one with all these
 * words. With a word such as "open", an app comes before a command that has the words.
 * @param {string} text What was said
 * @param {{ label: string, kind?: string }[]} rows
 * @returns {any} The row, or null when none or several fit
 */
function clearMatch(text, rows) {
    const only = (found) => found.length === 1 ? found[0] : null
    const same = (said, among) => only(among.filter(({ label }) => [label, label.replace(/^[^:]*: /, "")].some((name) => words(name).join(" ") === said.join(" "))))
    const fits = (said, among) => said.length ? only(among.filter(({ label }) => said.every((word) => words(label).includes(word)))) : null
    const said = words(text)
    if (!said.length) return null
    const name = OPEN.has(said[0]) ? said.slice(1) : OPEN.has(said[said.length - 1]) ? said.slice(0, -1) : []
    const apps = rows.filter(({ kind }) => kind === "app")
    return same(said, rows) ?? (name.length ? same(name, apps) ?? fits(name, apps) : null) ?? fits(said, rows)
}

module.exports = Object.assign((cl) => {
    let round = 0

    async function run(text) {
        const rows = (await Promise.all(["commands", "apps"].map((source) => cl.getRows(source)))).flat().filter((row) => row.command && row.command !== "voice.search")
        const row = clearMatch(text, rows)
        if (!row) return false
        await cl.executeCommand("quickOpen.hide")
        cl.alert(row.label)
        // The row of an app is itself what its command opens.
        cl.executeCommand(row.command, row.kind === "app" ? { app: row } : row.args)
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
