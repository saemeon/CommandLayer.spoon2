// Translates the selected text with macOS's own translation, which works on this Mac.

"use strict"

const { page, escapeHtml } = require("../lib/html.js")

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

function plugin(cl) {
    const nameOf = (language) => {
        try { return new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? language } catch { return language }
    }

    async function translate({ item, language }) {
        const text = (item?.text ?? (typeof item === "string" ? item : "")).trim()
        if (!text) { cl.alert("No text selected"); return undefined }
        const languages = cl.setting("languages")
        const guessed = await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", RECOGNISE], { input: text })
        const from = guessed.code === 0 ? likeliest(JSON.parse(guessed.stdout), languages) : ""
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
        name: "translate", displayName: "Translate",
        description: "Translates the selected text and copies the result. macOS translates it on this Mac, once you have downloaded the languages in System Settings. No text leaves the Mac.",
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
        ],
    }
}

module.exports = Object.assign(plugin, { likeliest })
