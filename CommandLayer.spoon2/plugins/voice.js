/**
 * Say a command instead of typing it. This is an experiment. The Spoon [VoiceInput](https://github.com/saemeon/Spoons2#voiceinput) listens: [load it](../extensions/spoons.md#load-a-spoon) in your `init.js` first. It needs macOS 26 and Apple's command line tools (`xcode-select --install`). Your voice stays on this Mac. The key is `ctrl+alt+v`, in every app. Change it, and everything else about voice, in the settings window under **Voice**, which is there once the Spoon is loaded.
 *
 * Tap the key and speak: it sends when you stop. Or hold it, speak and let go. Escape stops it. The first time it builds a small program, which takes some seconds, and macOS asks for the microphone.
 *
 * | You say | What happens |
 * | --- | --- |
 * | "dark mode", "open Safari, please" | The command or app with that name runs. |
 * | "project wiki", "open the wiki project" | The project wiki opens. The word says which list is meant, first or last. |
 * | "Reddit tab", "music folder", "Notes app" | The same for an open tab, a folder zoxide knows, and an app. |
 * | "close Spotify", "hide Safari" | The command for the app that you named. Quit asks first. |
 * | "put this window on the left" | Window: Left Half runs. "It" and "this" are the window in front. |
 * | "open Safari and continue" | Safari opens, and it listens for the next command. |
 * | "watch House" | A command with a prefix gets the rest, here the one of Plex. `voice.prefixes` lists the prefixes that you can say. |
 *
 * When several rows of that list fit, they are shown. `voice.lists` has these words, each with its list, so you can add one: `"bookmark": "browser.bookmarks"`. It replaces the shipped words, so keep those you use.
 *
 * A word that is heard wrongly again and again becomes a search word of the right command or app: `cmd+k`, `Add Search Words…`. For a row of a list, such as a project, it helps only when you type. When nothing fits, the search opens with what you said, without words such as "could you please".
 *
 * While a list is open after you spoke, it listens for your pick for some seconds:
 *
 * | You say | What happens |
 * | --- | --- |
 * | "two", "number two", "the second one" | The second row runs. |
 * | "yes" | The highlighted row runs. |
 * | "continue" | The highlighted row runs, and it listens for the next command. |
 * | "stop", "cancel", "wrong" | The list closes. |
 * | "no" | Nothing runs. "go" is often heard as "no", so it listens again. |
 * | anything else | It is taken as the next command. |
 *
 * What you mean is found by matchers, one after the other: a name, a row of a list, a prefix with a text, then Apple's language model. `voice.matchers` has their order. A [plugin](../write/more.md#a-matcher-for-what-you-say) can add one.
 *
 * `voice.languages` has the languages you speak, `en_US` by default. Each must be a language of Dictation in System Settings, Keyboard. `voice.silence` is how long you are quiet until it sends.
 *
 * ## Dictate
 *
 * `Dictate` writes what you say into the app in front, in place of running it. Give it a key, which works like that of `Speak a Command`:
 *
 * ```json
 * { "key": "ctrl+alt+d", "global": true, "command": "voice.dictate" }
 * ```
 *
 * It waits twice as long for you to go on as with a command, and stops after five minutes. The text is pasted at the end, so it stays on the clipboard.
 *
 * The text comes into a window first, where you can change it. `return` writes it into the app, `shift+return` begins a new line, and `escape` throws it away. To write it at once, switch the setting `voice.confirm` off.
 *
 * These are off by default, and need VoiceInput 0.3 or newer. They are in the settings window under Voice, or in `settings.json`:
 *
 * ```json
 * "voice.words": ["Zotero", "Typst"],
 * "voice.replace": { "cordo": "Quarto" },
 * "voice.cleanUp": true,
 * "voice.mute": true
 * ```
 *
 * - `voice.words`: names and terms that it should know, 100 at most. Short ones work best.
 * - `voice.replace`: what it hears and what it writes for it. It looks for whole words, and capitals do not matter.
 * - `voice.cleanUp`: filler words go, and Apple's language model on this Mac corrects spelling and punctuation. The text comes about a second later. It needs macOS 27 with Apple Intelligence, and you accept its terms once: run `sudo fm license` in a terminal. If the model fails, only the filler words go, and a message says why. Read the result: a model can make mistakes.
 * - `voice.mute`: the sound of the Mac is off while it listens.
 *
 * After an update of VoiceInput, the first press of the key builds its small program again.
 *
 * macOS has a dictation of its own, `Start Dictation`, which shows the words while you speak.
 *
 * ## Changelog
 *
 * - 0.4.0 (2027-01-02): What you dictated comes into a window with several lines.
 * - 0.3.0 (2027-01-02): The launcher shows what you dictated first. `"voice.confirm": false` writes it at once, as before.
 * - 0.2.0 (2027-01-02): Adds the setting `voice.confirm`.
 *
 * ## For keys and plugins of your own
 *
 * - `voice.search`, `voice.dictate`; the matchers `voice.matchName`, `voice.matchList`, `voice.matchPrefix` with `{ text, guesses }`.
 */

// Speak a command: hold a key, say it and let the key go. The command or app that was named runs.
// Or dictate: the text goes into the app in front. The Spoon VoiceInput listens and gives the text; what
// a command means is found by the matchers in a setting.

"use strict"

const sentence = require("../lib/sentence.js")
const spoken = require("../lib/spoken.js")

const SPOON = "VoiceInput"
// A key that was down for less is a tap: the listening goes on until you stop speaking.
const TAP = 0.5
const EVERY = 0.2
const LONGEST = 30
// Dictating, a person stops to think.
const DICTATION_LONGEST = 300
const DICTATION_QUIET = 2
// An answer is short.
const ANSWER_QUIET = 0.6
const ANSWER_LONGEST = 12

module.exports = (cl) => {
    // A method of the Spoon. What it throws, its console line has too.
    function ask(method, ...args) {
        const { value, error } = cl.host.spoons.call(SPOON, method, args)
        if (error) throw new Error(error)
        return value
    }
    const isLoaded = () => (cl.host.spoons?.list() ?? []).some(({ name }) => name === SPOON)
    const say = (error) => cl.alert(`Voice: ${String(error?.message ?? error).replace(/^VoiceInput: /, "")}`)

    // It listens in the theme of the launcher. A theme that it cannot take is a problem shown, once,
    // and keeps nobody from speaking: it throws before it takes the microphone.
    let isThemeWrong = false
    function openEar(options) {
        if (isThemeWrong) return ask("listen", options)
        try {
            return ask("listen", { ...options, theme: cl.theme() })
        } catch (error) {
            // A message on another option ends with the names of all options.
            if (!/\btheme\b/.test(error.message.replace(/There are:.*$/s, ""))) throw error
            isThemeWrong = true
            cl.problem(`Voice listens in its own colours. ${error.message}`)
            return ask("listen", options)
        }
    }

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
        try {
            await ask("build")
            cl.alert("Ready. Hold the key again and speak")
        } catch (error) {
            say(error)
        } finally {
            building = false
        }
    }

    /**
     * Listens once.
     * @param {(heard: { text?: string, guesses?: string[], problem?: string, error?: string } | null) => void} done
     * @param {{ held: boolean, quiet: number, longest: number, forList?: boolean, extra?: Record<string, any> }} how In seconds. `extra`: more options of the Spoon. `forList`: only while the launcher is open, which takes escape itself
     */
    function start(done, { held, quiet, longest, forList = false, extra = {} }) {
        /** @type {any} */
        const mine = { since: cl.host.now(), held }
        speaking = mine
        const end = (heard) => {
            if (speaking === mine) speaking = null
            done(heard)
        }
        try {
            mine.ear = openEar({
                ...extra, languages: cl.setting("languages"), longest, escape: !forList,
                // With the key still down a pause may be twice as long.
                silence: () => (mine.held ? 2 : 1) * quiet,
                onResult: end, onError: (error) => end({ error }), onCancel: () => end(null),
            })
        } catch (error) {
            end({ error: error.message })
            return
        }
        const look = () => {
            if (speaking !== mine) return
            if (cl.isOpen()) cl.host.after(EVERY, look)
            else mine.ear.cancel()
        }
        if (forList) look()
    }

    // The key ends what it began, too.
    const press = (begin) => async () => {
        if (speaking) { speaking.ear.finish(); return }
        if (!ask("isBuilt")) { await build(); return }
        begin(true)
    }

    // What was heard, or a word on why there is nothing. Null when it was stopped.
    function textOf(heard) {
        if (!heard) return null
        if (heard.error) { say(heard.error); return null }
        const text = heard.text?.trim()
        if (!text) cl.alert("Nothing heard")
        return text || null
    }

    // Only what is set: a VoiceInput before 0.3 refuses these options.
    function dictationOptions() {
        const { words, replace, cleanUp, mute } = Object.fromEntries(["words", "replace", "cleanUp", "mute"].map((name) => [name, cl.setting(name)]))
        return { ...(words.length && { words }), ...(Object.keys(replace).length && { replace }), ...(cleanUp && { cleanUp }), ...(mute && { mute }) }
    }

    /** The text as the person leaves it, or nothing. The launcher's field has one line only, so it is used just without forms. */
    async function confirmed(text) {
        const note = "The setting voice.confirm turns this step off."
        if (!cl.getCommands().some(({ id }) => id === "form.open")) return cl.executeCommand("quickOpen.input", { placeholder: `Return writes it into the app. ${note}`, value: text })
        const answers = await cl.executeCommand("form.open", { title: "Dictate", button: "Insert", note: `Return inserts the text, shift+return begins a new line. ${note}`, fields: [{ name: "text", placeholder: "Text", value: text, multiline: true }] })
        return answers?.text
    }

    const dictate = (held) => start(async (heard) => {
        const said = textOf(heard)
        if (!said) return
        if (heard.problem) cl.alert(`Not cleaned up: ${heard.problem}`)
        const text = cl.setting("confirm") ? await confirmed(said) : said
        if (text) cl.executeCommand("system.paste", { text })
    }, { extra: dictationOptions(), held, quiet: DICTATION_QUIET * cl.setting("silence"), longest: DICTATION_LONGEST })

    // Listens for a command. Without a held key it ends when nothing more is said.
    function listen(held) {
        // Some lists give their last rows at once and new ones a moment later, so they are asked while the person speaks.
        for (const { name } of cl.getSources()) if (Object.values(cl.setting("lists")).includes(name)) cl.getRows(name).catch((error) => cl.log("error", `voice: ${error.message}`))
        start((heard) => {
            const text = textOf(heard)
            if (text) act({ ...heard, text })
        }, { held, quiet: cl.setting("silence"), longest: LONGEST })
    }

    const listenAgain = () => { if (!speaking && ask("isBuilt")) listen(false) }
    const stop = () => speaking?.ear.cancel()

    // What is said to an open list, or nothing.
    const answer = () => new Promise((resolve) => {
        if (speaking || !ask("isBuilt")) { resolve(null); return }
        start((heard) => resolve(heard?.text?.trim() ? heard : null), { held: false, quiet: ANSWER_QUIET, longest: ANSWER_LONGEST, forList: true })
    })

    function release() {
        if (!speaking) return
        speaking.held = false
        if (cl.host.now() - speaking.since >= TAP * 1000) speaking.ear.finish()
    }

    return {
        name: "voice", displayName: "Voice", version: "0.4.0",
        description: "Runs a command that you say, or writes what you dictate into the app in front. Hold ctrl+alt+v, speak and let go; escape stops it. Give Dictate a key of its own. Needs the Spoon VoiceInput and the microphone. Your voice stays on this Mac.",
        categories: ["The Launcher"],
        permissions: { Microphone: "to hear you", "Control of Other Apps": "to paste what you dictate" },
        privacy: "Nothing. Your voice stays on this Mac.",
        links: { VoiceInput: "https://github.com/saemeon/Spoons2#voiceinput" },
        requires: ["voiceInputLoaded"],
        context: { voiceInputLoaded: {
            title: "Spoon VoiceInput", instant: true, get: isLoaded,
            hint: 'Load it in your init.js: hs.spoons.use("VoiceInput", { source: "saemeon/Spoons2" }). It needs macOS 26.',
        } },
        configuration: {
            silence: { category: "Voice", type: "number", default: 1.2, minimum: 0, description: "For how many seconds you are quiet until what you said is sent, and twice as long for Dictate. 0 waits for the key." },
            languages: { category: "Voice", type: "array", items: { type: "string" }, default: ["en_US"], description: "The languages you speak, such as en_US and de_CH. All are listened for at once. Each must be a language of Dictation in System Settings, Keyboard." },
            prefixes: { category: "Voice", type: "array", items: { type: "string" }, default: ["watch"], description: "The prefixes of commands that you can say before a text, such as watch of the Spoon MediaStack in “watch House”." },
            lists: { category: "Voice", type: "object", additionalProperties: { type: "string" }, default: { project: "projects", repository: "projects", link: "quicklinks.links", folder: "zoxide", tab: "browser.tabs", app: "apps", list: "shell.lists" }, description: "The lists whose rows you can say, each with the word that stands for it, such as in project wiki. It can come first or last." },
            words: { category: "Voice", type: "array", items: { type: "string", minLength: 1 }, maxItems: 100, default: [], description: "Names and terms that Dictate should know, such as Zotero. Short ones work best." },
            replace: { category: "Voice", type: "object", additionalProperties: { type: "string" }, default: {}, description: "What Dictate hears and what it writes for it, such as Quarto for cordo. Whole words; capitals do not matter." },
            cleanUp: { category: "Voice", type: "boolean", default: false, description: "Takes filler words out of what you dictate, and corrects spelling and punctuation with Apple's language model on this Mac. The text comes about a second later. Needs macOS 27 with Apple Intelligence." },
            mute: { category: "Voice", type: "boolean", default: false, description: "Turns the sound of the Mac off while Dictate listens." },
            confirm: { category: "Voice", type: "boolean", default: true, description: "Shows what you dictated in a window first, where you can change it. Off, it is written into the app in front at once." },
            matchers: { category: "Voice", type: "array", items: { type: "string", format: "command" }, default: ["voice.matchName", "voice.matchList", "voice.matchPrefix", "fm.match"], description: "The commands that find what you meant, asked in this order until one finds something: a name, a row of a list such as a project, a prefix with a text, and Apple's language model if it is switched on. When none does, the search opens." },
        },
        commands: [{
            id: "voice.search", title: "Speak a Command", description: "Listens, and runs what you say.", category: "Voice", keywords: ["speech", "microphone"], icon: { symbol: "mic" },
            run: press(listen), released: release,
        },
        {
            id: "voice.dictate", title: "Dictate", description: "Writes what you say into the app in front.", category: "Voice", keywords: ["speech", "microphone", "write"], icon: { symbol: "mic" },
            run: press(dictate), released: release,
        },
        { id: "voice.matchName", title: "Find a Name in What Was Said", palette: false, after: "stay", run: (said, ctx) => spoken.matchName(cl, said, ctx) },
        { id: "voice.matchList", title: "Find a Row of a List in What Was Said", palette: false, after: "stay", run: (said) => spoken.matchList(cl, said, cl.setting("lists")) },
        { id: "voice.matchPrefix", title: "Find a Prefix in What Was Said", palette: false, after: "stay", run: (said) => spoken.matchPrefix(cl, said, cl.setting("prefixes")) }],
        // It counts in every app, so it is taken only when something can listen.
        keybindings: isLoaded() ? [{ key: "ctrl+alt+v", command: "voice.search", global: true }] : [],
        dispose: stop,
    }
}
