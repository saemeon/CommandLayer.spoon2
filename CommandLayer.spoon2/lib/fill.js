// Fills `${key}` in a command given as data (a setting, a keybinding's args) from the context,
// and `${input:Question}` and `${pick:one,two}` with an answer.

"use strict"

/** A value as one word of a shell command line. */
const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

/** A value as an AppleScript string, with its quotes. */
const appleScriptString = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

const HOLE = /\$\{(?:([\w.]+)|(input|pick):([^}]*))\}/g

/** Thrown when the person leaves a question: nothing is to run then. */
class Left extends Error {}

/**
 * Fills the holes of a text. The values are read before the first question, since a question
 * opens the launcher and changes what is in front.
 * @param {string} text
 * @param {(key: string) => any} read Gives the value of a key, or a promise of it
 * @param {(value: string) => string} [escape] How a value is written into the text
 * @param {(question: { placeholder: string, options?: string[] }) => Promise<any>} [ask]
 * @returns {Promise<string>} A key with no value leaves nothing, written with `escape` too; the
 *   parts of a list are written one by one, with a space between
 */
async function fill(text, read, escape = String, ask) {
    const values = new Map()
    const holes = [...text.matchAll(HOLE)]
    for (const [, path] of holes) {
        const key = path?.split(".")[0]
        if (key && !values.has(key)) values.set(key, await read(key))
    }
    const answers = new Map()
    for (const [hole, , type, words] of holes) {
        if (!type || answers.has(hole)) continue
        const answer = await ask?.(type === "pick" ? { placeholder: "Which one", options: words.split(",").map((word) => word.trim()) } : { placeholder: words || "Text" })
        if (answer === undefined || answer === null) throw new Left("no answer")
        answers.set(hole, answer)
    }
    return text.replace(HOLE, (hole, path) => {
        let value = answers.get(hole)
        if (path) {
            const [key, ...fields] = path.split(".")
            value = values.get(key)
            for (const field of fields) value = value?.[field]
        }
        if (Array.isArray(value)) return value.map((each) => escape(String(each))).join(" ")
        return escape(value === undefined || value === null ? "" : String(value))
    })
}

/** What asks in the launcher, for `fill`. */
const asker = (cl) => (question) => cl.executeCommand("quickOpen.input", question)

/** The context keys a text names. */
const keysOf = (text) => [...new Set([...text.matchAll(HOLE)].flatMap(([, path]) => path ? [path.split(".")[0]] : []))]

module.exports = { fill, asker, keysOf, Left, shellQuote, appleScriptString }
