// Speak instead of typing: the launcher opens with macOS's dictation on. The launcher's own search
// does the rest, so nothing here has to know the commands.

"use strict"

// The search field takes dictation a moment after the launcher opens.
const EVERY = 0.1
const TRIES = 20

module.exports = (cl) => {
    let round = 0

    async function search() {
        const mine = ++round
        await cl.executeCommand("quickOpen")
        const start = (left) => {
            if (mine !== round || cl.host.voice.dictate()) return
            if (left) cl.host.after(EVERY, () => start(left - 1))
            else cl.alert("Dictation did not start. Is it on in System Settings, Keyboard?")
        }
        cl.host.after(EVERY, () => start(TRIES))
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Opens the launcher with macOS's dictation on, so you say what you look for. Give Search by Voice a key.",
        commands: [{ id: "voice.search", title: "Search by Voice", category: "Voice", keywords: ["dictation", "speech", "microphone"], icon: { symbol: "mic" }, run: search }],
        dispose: () => { round++ },
    }
}
