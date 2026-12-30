// Speak a command: hold a key, say it and let the key go. The command or app that was named runs.
// Voice only gives the text and hears the answers; what it means is found by the matchers in a setting.

"use strict"

const sentence = require("../lib/sentence.js")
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

    // The commands that find what was meant, one after the other. One whose plugin is off is left out.
    const matchers = () => cl.setting("matchers").filter((id) => cl.getCommands().some((command) => command.id === id)).map((id) => (said) => cl.executeCommand(id, said))

    async function act(heard) {
        for (let said = heard; said;) {
            const { said: other, next } = await sentence.follow(cl, said, { matchers: matchers(), hear: { answer, stop } })
            if (next) listenAgain()
            // Something else was said in place of an answer.
            said = other
        }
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
     * @param {{ held: boolean, quiet: number, longest: number, forList?: boolean }} how In seconds. `forList`: only while the launcher is open, which takes escape itself
     */
    function start(done, { held, quiet, longest, forList = false }) {
        /** @type {any} */
        const mine = { since: cl.host.now(), held, heard: "", changed: 0 }
        speaking = mine
        mine.ear = voice.listen(cl.setting("languages"), (heard) => {
            if (speaking === mine) speaking = null
            done(heard)
        }, (text) => { if (text.trim() !== mine.heard) { mine.heard = text.trim(); mine.changed = cl.host.now() } }, !forList)
        // With the key still down a pause may be twice as long.
        const look = () => {
            if (speaking !== mine) return
            if (forList && !cl.isOpen()) mine.ear.cancel()
            else if (mine.heard && cl.host.now() - mine.changed >= (mine.held ? 2 : 1) * quiet * 1000) mine.ear.finish()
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
        // Some lists give their last rows at once and new ones a moment later, so they are asked while the person speaks.
        for (const { name } of cl.getSources()) if (Object.values(cl.setting("lists")).includes(name)) cl.getRows(name).catch((error) => cl.log("error", `voice: ${error.message}`))
        start((heard) => {
            if (!heard) return
            if (heard.error) cl.alert(`Voice: ${heard.error}`)
            else if (heard.text?.trim()) act({ ...heard, text: heard.text.trim() })
            else cl.alert("Nothing heard")
        }, { held, quiet: cl.setting("silence"), longest: LONGEST })
    }

    const listenAgain = () => { if (!speaking && voice.isBuilt()) listen(false) }
    const stop = () => speaking?.ear.cancel()

    // What is said to an open list, or nothing.
    const answer = () => new Promise((resolve) => {
        if (speaking || !voice.isBuilt()) { resolve(null); return }
        start((heard) => resolve(heard?.text?.trim() ? heard : null), { held: false, quiet: ANSWER_QUIET, longest: ANSWER_LONGEST, forList: true })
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
            lists: { type: "object", additionalProperties: { type: "string" }, default: { project: "projects", repository: "projects", link: "quicklinks.links", folder: "zoxide", tab: "browser.tabs", app: "apps", list: "shell.lists" }, description: "The lists whose rows you can say, each with the word that stands for it, such as in project wiki. It can come first or last." },
            matchers: { type: "array", items: { type: "string", format: "command" }, default: ["voice.matchName", "voice.matchList", "voice.matchPrefix", "fm.match"], description: "The commands that find what you meant, asked in this order until one finds something: a name, a row of a list such as a project, a prefix with a text, and Apple's language model if it is switched on. When none does, the search opens." },
        },
        commands: [{
            id: "voice.search", title: "Speak a Command", category: "Voice", keywords: ["speech", "microphone"], icon: { symbol: "mic" },
            run: press, released: release,
        },
        { id: "voice.matchName", title: "Find a Name in What Was Said", palette: false, after: "stay", run: (said, ctx) => spoken.matchName(cl, said, ctx) },
        { id: "voice.matchList", title: "Find a Row of a List in What Was Said", palette: false, after: "stay", run: (said) => spoken.matchList(cl, said, cl.setting("lists")) },
        { id: "voice.matchPrefix", title: "Find a Prefix in What Was Said", palette: false, after: "stay", run: (said) => spoken.matchPrefix(cl, said, cl.setting("prefixes")) }],
        dispose: stop,
    }
}
