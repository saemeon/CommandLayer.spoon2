// Speak a command: hold a key, say it and let the key go. Another command gets the text, such as
// `fm.run`, or the names of the commands and apps are looked through.

"use strict"

const spoken = require("../lib/spoken.js")

// A key that was down for less is a tap: the listening goes on until the next one.
const TAP = 0.5
const LONGEST = 30

module.exports = (cl) => {
    /** @type {{ since: number, ear: { finish: () => void, cancel: () => void } } | null} */
    let speaking = null
    let building = false

    async function act(text) {
        const command = cl.setting("command")
        if (cl.getCommands().some(({ id }) => id === command)) return cl.executeCommand(command, { text })
        const row = spoken.clearMatch(text, await spoken.rowsToSay(cl, ["fm.", "voice."]))
        // Without a clear one the list opens, with what was said in its field.
        return row ? spoken.run(cl, row) : cl.executeCommand("quickOpen", { query: text })
    }

    async function build() {
        if (building) return
        building = true
        cl.alert("Preparing the listener once. This takes some seconds…")
        const error = await cl.host.voice.build()
        building = false
        cl.alert(error ? `Voice: ${error}` : "Ready. Hold the key again and speak")
    }

    async function press() {
        if (speaking) { speaking.ear.finish(); return }
        if (!cl.host.voice.isBuilt()) { await build(); return }
        /** @type {any} */
        const mine = { since: cl.host.now() }
        speaking = mine
        mine.ear = cl.host.voice.listen(cl.setting("languages"), (heard) => {
            if (speaking === mine) speaking = null
            if (!heard) return
            if (heard.error) cl.alert(`Voice: ${heard.error}`)
            else if (heard.text?.trim()) act(heard.text.trim())
            else cl.alert("Nothing heard")
        })
        cl.host.after(LONGEST, () => { if (speaking === mine) mine.ear.finish() })
    }

    function release() {
        if (speaking && cl.host.now() - speaking.since >= TAP * 1000) speaking.ear.finish()
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Say a command instead of typing it. Give Speak a Command a key: hold it, speak and let it go, or tap it before and after. Escape stops it. Your voice stays on this Mac.",
        requires: { name: "Swift", program: "swiftc", install: "Run xcode-select --install in a terminal. The listener is built with it, once. It needs macOS 26." },
        configuration: {
            languages: { type: "array", items: { type: "string" }, default: ["en_US"], description: "The languages you speak, such as en_US and de_CH. All are listened for at once. Each must be a language of Dictation in System Settings, Keyboard." },
            command: { type: "string", format: "command", default: "fm.run", description: "The command that gets what you said, as its argument text. While that command is switched off, a command or app whose name you said runs." },
        },
        commands: [{
            id: "voice.search", title: "Speak a Command", category: "Voice", keywords: ["speech", "microphone"], icon: { symbol: "mic" },
            run: press, released: release,
        }],
        dispose: () => { speaking?.ear.cancel() },
    }
}
