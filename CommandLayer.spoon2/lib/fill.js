// Fills `${key}` in a command given as data (a setting, a keybinding's args) from the context,
// and `${input:Question}` and `${pick:one,two}` with an answer.

"use strict"

/** A value as one word of a shell command line. */
const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

/** A value as an AppleScript string, with its quotes. */
const appleScriptString = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

const HOLE = /\$\{(?:([\w.]+)|(input|pick):([^}]*))\}/g

/** The questions of a text, each once. The name of one is its hole. */
const questionsOf = (text) => [...new Map([...text.matchAll(HOLE)].filter(([, , type]) => type).map(([name, , type, words]) =>
    [name, type === "pick" ? { name, placeholder: "Which one", options: words.split(",").map((word) => word.trim()) } : { name, placeholder: words || "Text" }])).values()]

/** Thrown when the person leaves a question: nothing is to run then. */
class Left extends Error {}

/**
 * Fills the holes of a text. The values are read before the first question, since a question
 * opens the launcher and changes what is in front.
 * @param {string} text
 * @param {(key: string) => any} read Gives the value of a key, or a promise of it
 * @param {(value: string) => string} [escape] How a value is written into the text
 * @param {(questions: { name: string, placeholder: string, options?: string[] }[]) => Promise<Record<string, any> | undefined>} [ask]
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
    const questions = questionsOf(text)
    const answers = questions.length ? await ask?.(questions) : {}
    if (!answers) throw new Left("no answer")
    return text.replace(HOLE, (hole, path) => {
        let value = answers[hole]
        if (path) {
            const [key, ...fields] = path.split(".")
            value = values.get(key)
            for (const field of fields) value = value?.[field]
        }
        if (Array.isArray(value)) return value.map((each) => escape(String(each))).join(" ")
        return escape(value === undefined || value === null ? "" : String(value))
    })
}

/** Asks one question after the other in the launcher. Nothing when one was left. */
async function askEach(cl, questions) {
    const answers = {}
    for (const { name, placeholder, options } of questions) {
        const answer = await cl.executeCommand("quickOpen.input", { placeholder, options })
        if (answer === undefined || answer === null) return undefined
        answers[name] = answer
    }
    return answers
}

/**
 * What asks, for `fill`: the launcher for one answer, a form for more.
 * @param {any} cl
 * @param {string} [title] What the form is for
 */
const asker = (cl, title) => (questions) => questions.length > 1 && cl.getCommands().some((command) => command.id === "form.open")
    ? cl.executeCommand("form.open", { title, fields: questions }) : askEach(cl, questions)

/** The context keys a text names. */
const keysOf = (text) => [...new Set([...text.matchAll(HOLE)].flatMap(([, path]) => path ? [path.split(".")[0]] : []))]

// These fill `cmd` and `script` themselves, each value written so that it stays one word.
const FILLS = ["shell.run", "applescript.run"]

async function filledIn(value, read) {
    if (typeof value === "string") return fill(value, read)
    if (Array.isArray(value)) return Promise.all(value.map((each) => filledIn(each, read)))
    if (typeof value !== "object" || value === null) return value
    const parts = []
    // A command line in another command's arguments is filled as one for the shell.
    for (const [key, each] of Object.entries(value)) parts.push([key, key === "cmd" && typeof each === "string" ? await fill(each, read, shellQuote) : await filledIn(each, read)])
    return Object.fromEntries(parts)
}

/**
 * Fills the arguments that a person wrote for a command.
 * @param {string} command Its id
 * @param {Record<string, any>} args
 * @param {Record<string, any>} values What `${key}` stands for
 * @param {(key: string) => any} read Reads one of `values`, or a context key
 */
const fillArgs = async (command, args, values, read) => FILLS.includes(command) ? { ...args, values } : filledIn(args, read)

module.exports = { fillArgs, fill, asker, askEach, questionsOf, keysOf, Left, shellQuote, appleScriptString }
