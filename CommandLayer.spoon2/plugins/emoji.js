// All emoji as a grid, found by their name and by the words that macOS knows for them. A pick pastes
// one. Names, words and order are read from macOS, so a new emoji is here once macOS has it.

"use strict"

const FOLDER = "/System/Library/PrivateFrameworks/CoreEmoji.framework/Versions/A/Resources"
const NAMES = `${FOLDER}/en.lproj/AppleName.strings`
const WORDS = `${FOLDER}/SearchModel-en/document_index.plist`
const NUMBERED = `${FOLDER}/emojimeta.dat`
const FIRST = "😀"
const FONT = "AppleColorEmoji"

// The order of Unicode, as in every picker: faces first, flags last.
const ORDER = new Intl.Collator("en-u-co-emoji")

/**
 * The rows, from what macOS keeps.
 * @param {Record<string, string>} names The name of each emoji
 * @param {Record<string, Record<string, { w: number }>>} words The words of each emoji by its number, counted from 1. A word of many emoji weighs less
 * @param {string[]} numbered The emoji by number, from the first on
 * @returns {any[]}
 */
function rowsOf(names, words, numbered) {
    const numbers = new Map(numbered.map((emoji, index) => [emoji, index + 1]))
    const wordsOf = (emoji) => Object.entries(words[numbers.get(emoji) ?? 0] ?? {})
        .sort(([, a], [, b]) => b.w - a.w).map(([word]) => word)
        // "in" and "u" find half of all emoji.
        .filter((word) => word.length > 2 || word === "ok" || word === "no")
    // macOS has entries of its own there too, such as a flag for one country.
    return Object.keys(names).filter((emoji) => !/[@A-Za-z]/.test(emoji)).sort(ORDER.compare).map((emoji) => ({
        kind: "emoji", id: emoji, label: names[emoji], description: emoji, keywords: [emoji, ...wordsOf(emoji)],
        icon: { font: FONT, glyph: emoji }, command: "emoji.insert",
    }))
}

function plugin(cl) {
    /** @type {Promise<any[]> | null} */
    let read = null

    // Hammerspoon hands over output in pieces of 16 KB and drops one that is cut inside a character.
    // So the output is ASCII, with each other character as \uXXXX.
    async function output(command, path) {
        const { code, stdout, stderr } = await cl.exec("/bin/sh", ["-c", `${command} | iconv -c -f UTF-8 -t JAVA`, "sh", path])
        if (code !== 0 || !stdout) throw new Error(stderr.trim() || `${path} could not be read`)
        return stdout
    }

    const json = async (path) => JSON.parse(await output('plutil -convert json -o - "$1"', path))

    // The file is not text, but the emoji in it are, each with a zero byte after it.
    async function numbered() {
        const lines = (await output("LC_ALL=C tr '\\000' '\\n' < \"$1\"", NUMBERED))
            .replace(/\\u([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(parseInt(code, 16))).split("\n")
        return lines.slice(lines.indexOf(FIRST))
    }

    async function load() {
        // Without the words an emoji is still found by its name.
        const found = Promise.all([json(WORDS), numbered()]).catch((error) => { cl.log("error", `emoji: no search words: ${error.message}`); return [{}, []] })
        const names = await json(NAMES)
        const [words, emoji] = await found
        return rowsOf(names, words, emoji)
    }

    async function rows() {
        try {
            return await (read ??= load())
        } catch (error) {
            read = null
            cl.log("error", `emoji: ${error.message}`)
            return [{ label: "The emoji of macOS could not be read", enabled: false, alwaysShow: true, icon: { symbol: "exclamationmark.triangle" } }]
        }
    }

    const textOf = (emoji) => typeof emoji === "string" ? emoji : emoji.id
    const args = { emoji: { kind: "emoji", placeholder: "Which emoji" } }

    return {
        name: "emoji", displayName: "Emoji",
        description: "Shows all emoji as a grid and pastes the one you pick. Finds them by name and by other words, such as lol or congrats. macOS brings the names and the words, in English.",
        commands: [
            { id: "emoji.insert", title: "Insert Emoji", category: "Emoji", icon: { symbol: "face.smiling" }, palette: false, args, run: ({ emoji }) => cl.executeCommand("system.paste", { text: textOf(emoji) }) },
            { id: "emoji.copy", title: "Copy Emoji", category: "Emoji", icon: { symbol: "doc.on.doc" }, palette: false, args, run: ({ emoji }) => cl.executeCommand("system.copy", { text: textOf(emoji) }) },
        ],
        sources: { "emoji.list": { mode: "list", kinds: ["emoji"], pickers: ["emoji"], rows } },
        pickers: [{ name: "emoji", title: "Emoji", description: "All emoji. Return pastes one into the app in front.", keywords: ["smiley", "emoticon"], presenter: "grid", placeholder: "Find an emoji, such as party or lol", empty: "No such emoji" }],
    }
}

module.exports = Object.assign(plugin, { rowsOf })
