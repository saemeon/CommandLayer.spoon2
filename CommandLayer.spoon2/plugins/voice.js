// Speak instead of typing: the launcher opens with macOS's dictation on. Hold the key, speak and let it
// go, or tap it and tap it again. Another command gets the text, such as `fm.run`, or the launcher's own
// names are looked through.

"use strict"

const spoken = require("../lib/spoken.js")

const EVERY = 0.1
// The search field takes dictation a moment after the launcher opens.
const START_WITHIN = 2
// A key that was down for less is a tap: dictation stays on until the next one.
const TAP = 0.5
// Dictation writes the last words a little after they were said.
const QUIET = 0.7
const END_WITHIN = 4

module.exports = (cl) => {
    /** @type {{ since: number, ending: boolean } | null} */
    let speaking = null

    const isOver = (mine) => speaking !== mine || !cl.isOpen()

    async function finish(mine) {
        if (isOver(mine) || mine.ending) return
        mine.ending = true
        let [last, quiet, waited] = ["", 0, 0]
        const look = () => {
            if (isOver(mine)) return
            const text = cl.host.voice.text()
            // The field now asks for something else.
            if (text === null) { speaking = null; return }
            quiet = text === last ? quiet + EVERY : 0
            last = text
            waited += EVERY
            if ((!text || quiet < QUIET) && waited < END_WITHIN) { cl.host.after(EVERY, look); return }
            speaking = null
            cl.host.voice.stop()
            if (text.trim()) act(text.trim())
            else { cl.executeCommand("quickOpen.hide"); cl.alert("Nothing heard") }
        }
        look()
    }

    async function act(text) {
        const command = cl.setting("command")
        if (cl.getCommands().some(({ id }) => id === command)) {
            await cl.executeCommand("quickOpen.hide")
            return cl.executeCommand(command, { text })
        }
        const row = spoken.clearMatch(text, await spoken.rowsToSay(cl, ["fm.", "voice."]))
        // Without a clear one the list stays, with what was said in its field.
        return row ? spoken.run(cl, row) : undefined
    }

    async function press() {
        if (speaking && cl.isOpen()) { finish(speaking); return }
        const mine = speaking = { since: cl.host.now(), ending: false }
        await cl.executeCommand("quickOpen", { query: "" })
        let waited = 0
        const start = () => {
            if (isOver(mine)) return
            if (cl.host.voice.start()) return
            waited += EVERY
            if (waited < START_WITHIN) cl.host.after(EVERY, start)
            else { speaking = null; cl.alert("Dictation did not start. Is it on in System Settings, Keyboard? If it is, quit Hammerspoon 2 and open it again.") }
        }
        cl.host.after(EVERY, start)
    }

    function release() {
        if (speaking && cl.host.now() - speaking.since >= TAP * 1000) finish(speaking)
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Say a command instead of typing it, with macOS's dictation. Give Speak a Command a key: hold it, speak and let it go, or tap it before and after.",
        configuration: {
            command: { type: "string", format: "command", default: "fm.run", description: "The command that gets what you said, as its argument text. While that command is switched off, a command or app whose name you said runs." },
        },
        commands: [{
            id: "voice.search", title: "Speak a Command", category: "Voice", keywords: ["dictation", "speech", "microphone"], icon: { symbol: "mic" },
            after: "stay", run: press, released: release,
        }],
        dispose: () => { speaking = null },
    }
}
