/**
 * - Type a text and its language, such as `good morning in german` or `guten Morgen auf Englisch`. When you stop typing, the translation is a row. Pick it to copy it. The name of the language has to be the last word. A text that starts with a number is left to [units and dates](units.md).
 * - `Translate` translates the selected text into the first of your languages, `translate.languages`, and a text in that language into the next. `Translate Into…` asks which of these languages it is. The result is shown and copied; the selected text stays.
 *
 * ```launcher
 * # A text with a language behind it is translated
 * type good morning in german
 * ```
 *
 * macOS translates on this Mac. Download the languages first: System Settings, General, Language & Region, Translation Languages.
 *
 * ## For keys and plugins of your own
 *
 * - `translate.text` with `{ item }`, `translate.into` with `{ item, language }`; the source `translate.answer` in the root, a `text` with the id `translation`. It waits for a pause in the typing itself, as a `delay` would hold up every other text.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// Translates the selected text, and a text typed with its language behind it ("good morning in german"),
// with macOS's own translation, which works on this Mac.

"use strict"

const { page, escapeHtml } = require("../lib/html.js")
const { waiting } = require("../lib/wait.js")

// How likely each language is for a text, by macOS's Natural Language framework. The text comes from the input.
const RECOGNISE = `ObjC.import("NaturalLanguage"); ObjC.import("Foundation")
function run() {
  const data = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile
  const recogniser = $.NLLanguageRecognizer.alloc.init
  recogniser.processString($.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding))
  return JSON.stringify(ObjC.deepUnwrap(recogniser.languageHypothesesWithMaximum(8)) || {})
}`
// A short text fits many languages ("The cat sat on the mat" looks Turkish), so one of the person's own counts more.
const OWN_WEIGHT = 10
const WHERE = "System Settings, General, Language & Region, Translation Languages"
const SHORT = 200

// What macOS translates into. Each is found by its name in English, in the person's languages and in itself.
const TARGETS = ["ar", "zh", "nl", "en", "fr", "de", "hi", "id", "it", "ja", "ko", "pl", "pt", "ru", "es", "th", "tr", "uk", "vi"]
// Only a whole phrase, and the name of a language has to end it. One that starts with a number, or with a
// currency, is about units, times or dates.
const PHRASE = /^(?![\d$€£¥+-])(.*\p{L}.*?)\s+(?:in|into|auf|ins)\s+(\p{L}+)$/u
const PAUSE_SECONDS = 0.6

const base = (language) => language.split("-")[0].toLowerCase()

/**
 * The likeliest language, or "" for a text without words.
 * @param {Record<string, number>} guesses
 * @param {string[]} own
 */
function likeliest(guesses, own) {
    const weight = ([language, share]) => share * (own.some((each) => base(each) === base(language)) ? OWN_WEIGHT : 1)
    return Object.entries(guesses).sort((a, b) => weight(b) - weight(a))[0]?.[0] ?? ""
}

/** @param {string} language @param {string} inLanguage */
function nameIn(language, inLanguage) {
    try { return new Intl.DisplayNames([inLanguage], { type: "language" }).of(language)?.toLowerCase() } catch { return undefined }
}

/**
 * The text and the language that a phrase asks for.
 * @param {string} query
 * @param {string[]} own The person's languages
 * @returns {{ text: string, to: string } | null}
 */
function parsePhrase(query, own) {
    const [, text, name] = PHRASE.exec(query.trim()) ?? []
    if (!text || (text.match(/\p{L}/gu) ?? []).length < 2) return null
    const wanted = name.toLowerCase()
    const code = TARGETS.find((each) => ["en", each, ...own].some((inLanguage) => nameIn(each, inLanguage) === wanted))
    // One of the person's own can say more, such as de-CH.
    return code ? { text: text.trim(), to: own.find((each) => base(each) === code) ?? code } : null
}

function plugin(cl) {
    const nameOf = (language) => {
        try { return new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? language } catch { return language }
    }

    async function guessesOf(text) {
        const { code, stdout } = await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", RECOGNISE], { input: text })
        return code === 0 ? JSON.parse(stdout) : {}
    }

    // The translation of what is typed, once the typing pauses. A source's `delay` would hold every other text up too.
    async function answer({ text, to }, signal) {
        await waiting(cl)(PAUSE_SECONDS)
        if (signal.aborted) return []
        const own = cl.setting("languages")
        // Nobody asks for a language that the text is in already, so that guess is a wrong one.
        const guesses = Object.fromEntries(Object.entries(await guessesOf(text)).filter(([language]) => base(language) !== base(to)))
        const from = likeliest(guesses, own) || own.find((each) => base(each) !== base(to))
        if (signal.aborted || !from) return []
        const status = await cl.host.translation.status(from, to)
        if (signal.aborted || !["installed", "supported"].includes(status)) return []
        const languages = `${nameOf(from)} to ${nameOf(to)}`
        // The id is not the text: history is kept under it, in a file.
        const row = { kind: "text", id: "translation", icon: { symbol: "globe" } }
        if (status === "supported") return [{ ...row, label: `Download ${nameOf(from)} and ${nameOf(to)} to translate this`, description: WHERE, enabled: false }]
        const result = await cl.host.translation.translate(text, from, to)
        return signal.aborted ? [] : [{ ...row, label: result, text: result, description: `${text} · ${languages}`, command: "translate.copy" }]
    }

    async function translate({ item, language }) {
        const text = (item?.text ?? (typeof item === "string" ? item : "")).trim()
        if (!text) { cl.alert("No text selected"); return undefined }
        const languages = cl.setting("languages")
        const from = likeliest(await guessesOf(text), languages)
        if (!from) { cl.alert("The language of the text could not be recognised"); return undefined }
        // Into the first language, and a text that is in it already into the next one.
        const to = language ?? languages.find((each) => base(each) !== base(from))
        if (!to || base(to) === base(from)) { cl.alert(`The text is in ${nameOf(from)} already`); return undefined }
        const status = await cl.host.translation.status(from, to)
        if (status !== "installed") {
            cl.alert(status === "supported" ? `Download ${nameOf(from)} and ${nameOf(to)} first: ${WHERE}` : `macOS does not translate ${nameOf(from)} into ${nameOf(to)}`)
            return undefined
        }
        const result = await cl.host.translation.translate(text, from, to)
        await cl.executeCommand("system.copy", { text: result })
        if (result.length <= SHORT) cl.alert(`${result}\n(copied)`)
        else await cl.executeCommand("webview.open", { title: `${nameOf(from)} to ${nameOf(to)}, copied`, html: page(`<pre>${escapeHtml(result)}</pre>`) })
        return result
    }

    const item = { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true }

    return {
        name: "translate", displayName: "Translate", version: "0.1.1",
        description: "Translates the selected text, or what you type with a language after it, such as “good morning in german”, and copies the result. Download the languages in System Settings first. No text leaves this Mac.",
        categories: ["Text", "AI"],
        permissions: { "Control of Other Apps": "to read the selected text" },
        privacy: "Nothing. macOS translates on this Mac.",
        configuration: {
            languages: {
                type: "array", items: { type: "string", pattern: "^[a-z]{2,3}(-[A-Z]{2})?$", patternErrorMessage: "a language code such as en or de-CH" }, default: ["en", "de"], uniqueItems: true,
                description: "Your languages, as codes such as en or de. A text is translated into the first one, and a text in that language into the next.",
            },
        },
        commands: [
            { id: "translate.text", title: "Translate", category: "Translate", icon: { symbol: "globe" }, args: { item }, run: translate },
            {
                id: "translate.into", title: "Translate Into…", category: "Translate", icon: { symbol: "globe" },
                args: { item, language: { options: () => cl.setting("languages").map((language) => ({ label: nameOf(language), value: language, description: language })), placeholder: "Into which language" } },
                run: translate,
            },
            { id: "translate.copy", title: "Copy Translation", category: "Translate", icon: { symbol: "doc.on.doc" }, palette: false, args: { item: { when: "viewItem == 'text' && id == 'translation'" } }, run: ({ item }) => cl.executeCommand("system.copy", { text: item.text }) },
        ],
        sources: {
            "translate.answer": {
                mode: "search", kinds: ["text"], pickers: ["root"],
                // Any other text is answered at once: a promise would show "Searching…".
                rows: (query, ctx, signal) => {
                    const phrase = parsePhrase(query, cl.setting("languages"))
                    return phrase ? answer(phrase, signal) : []
                },
            },
        },
    }
}

module.exports = Object.assign(plugin, { likeliest, parsePhrase })
