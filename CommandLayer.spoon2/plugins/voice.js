// Speak a command: hold a key, say it and let the key go. The command or app that was named runs.
// Another sentence goes to a command, such as `fm.run`.

"use strict"

const spoken = require("../lib/spoken.js")

// A key that was down for less is a tap: the listening goes on until you stop speaking.
const TAP = 0.5
const EVERY = 0.2
const LONGEST = 30
// An answer is short.
const ANSWER_QUIET = 0.6
const ANSWER_LONGEST = 12

module.exports = (cl) => {
    const { voice } = cl.host
    /** @type {{ since: number, held: boolean, ear: { finish: () => void, cancel: () => void } } | null} */
    let speaking = null
    let building = false

    async function act(heard) {
        const { text, guesses, next } = spoken.withoutContinue(heard)
        const row = spoken.firstMatch(guesses, await spoken.rowsToSay(cl, ["fm.", "voice."]))
        if (row) {
            await spoken.run(cl, row)
            return next ? cl.executeCommand("voice.next") : undefined
        }
        const asked = spoken.withPrefix(guesses, cl.setting("prefixes"), cl.getCommands())
        if (asked) {
            await cl.executeCommand(asked.id, asked.args)
            return next ? cl.executeCommand("voice.next") : undefined
        }
        const command = cl.setting("command")
        if (cl.getCommands().some(({ id }) => id === command)) return cl.executeCommand(command, { text, byVoice: true, next })
        // The list opens, with what was said in its field.
        return cl.executeCommand("quickOpen", { query: text })
    }

    async function build() {
        if (building) return
        building = true
        cl.alert("Preparing the listener once. This takes some seconds…")
        const error = await voice.build()
        building = false
        cl.alert(error ? `Voice: ${error}` : "Ready. Hold the key again and speak")
    }

    /**
     * Listens once.
     * @param {(heard: { text?: string, guesses?: string[], error?: string } | null) => void} done
     * @param {{ held: boolean, quiet: number, longest: number, takesEscape?: boolean }} how In seconds
     */
    function start(done, { held, quiet, longest, takesEscape = true }) {
        /** @type {any} */
        const mine = { since: cl.host.now(), held, heard: "", changed: 0 }
        speaking = mine
        mine.ear = voice.listen(cl.setting("languages"), (heard) => {
            if (speaking === mine) speaking = null
            done(heard)
        }, (text) => { if (text.trim() !== mine.heard) { mine.heard = text.trim(); mine.changed = cl.host.now() } }, takesEscape)
        // With the key still down a pause may be twice as long.
        const look = () => {
            if (speaking !== mine) return
            if (mine.heard && cl.host.now() - mine.changed >= (mine.held ? 2 : 1) * quiet * 1000) mine.ear.finish()
            else cl.host.after(EVERY, look)
        }
        if (quiet) look()
        cl.host.after(longest, () => { if (speaking === mine) mine.ear.finish() })
    }

    async function press() {
        if (speaking) { speaking.ear.finish(); return }
        if (!voice.isBuilt()) { await build(); return }
        listen(true)
    }

    // Listens for a command. Without a held key it ends when nothing more is said.
    function listen(held) {
        start((heard) => {
            if (!heard) return
            if (heard.error) cl.alert(`Voice: ${heard.error}`)
            else if (heard.text?.trim()) act({ ...heard, text: heard.text.trim() })
            else cl.alert("Nothing heard")
        }, { held, quiet: cl.setting("silence"), longest: LONGEST })
    }

    // For a question that another plugin asks: what was said, or nothing.
    const answer = () => new Promise((resolve) => {
        if (speaking || !voice.isBuilt()) { resolve(null); return }
        start((heard) => resolve(heard?.text?.trim() ? heard : null), { held: false, quiet: ANSWER_QUIET, longest: ANSWER_LONGEST, takesEscape: false })
    })

    function release() {
        if (!speaking) return
        speaking.held = false
        if (cl.host.now() - speaking.since >= TAP * 1000) speaking.ear.finish()
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Say a command instead of typing it. Give Speak a Command a key: hold it, speak and let it go, or tap it and speak. Escape stops it. Your voice stays on this Mac.",
        requires: ["swiftInstalled"],
        context: { swiftInstalled: { title: "Swift", instant: true, get: () => cl.host.hasProgram("swiftc"), hint: "Run xcode-select --install in a terminal. The listener is built with it, once. It needs macOS 26." } },
        configuration: {
            silence: { type: "number", default: 1.2, minimum: 0, description: "For how many seconds you are quiet until what you said is sent. 0 waits for the key." },
            languages: { type: "array", items: { type: "string" }, default: ["en_US"], description: "The languages you speak, such as en_US and de_CH. All are listened for at once. Each must be a language of Dictation in System Settings, Keyboard." },
            prefixes: { type: "array", items: { type: "string" }, default: ["watch"], description: "The prefixes that you can say before a text, such as watch in “watch House”." },
            command: { type: "string", format: "command", default: "fm.run", description: "The command that gets what you said, as its argument text, when it names no command or app. While that command is switched off, the search opens with it." },
        },
        commands: [{
            id: "voice.search", title: "Speak a Command", category: "Voice", keywords: ["speech", "microphone"], icon: { symbol: "mic" },
            run: press, released: release,
        },
        { id: "voice.act", title: "Act on What Was Said", palette: false, run: act },
        { id: "voice.next", title: "Listen for the Next Command", palette: false, run: () => { if (!speaking && voice.isBuilt()) listen(false) } },
        { id: "voice.answer", title: "Hear an Answer", palette: false, after: "stay", run: answer },
        { id: "voice.stop", title: "Stop Listening", palette: false, after: "stay", run: () => speaking?.ear.cancel() }],
        dispose: () => { speaking?.ear.cancel() },
    }
}
