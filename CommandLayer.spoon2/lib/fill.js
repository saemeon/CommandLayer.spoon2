// Fills `${key}` in a command given as data (a setting, a keybinding's args) from the context,
// `${date}` with the time now, and `${input:Question}` and `${pick:one,two}` with an answer.

"use strict"

/** A value as one word of a shell command line. */
const shellQuote = (value) => `'${String(value).replace(/'/g, "'\\''")}'`

/** A value as an AppleScript string, with its quotes. */
const appleScriptString = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`

// What the shell reads inside is left alone: in `${NAME:-${key}}` only the inner one is a hole.
const HOLE = /\$\{((?:input|pick):[^}]*|[^{}$]*)\}/g

// Written after the name as in VS Code's snippets, `${1:/upcase}`. VS Code has no word for `trim`.
/** @type {Record<string, (text: string) => string>} */
const MODIFIERS = {
    upcase: (text) => text.toUpperCase(),
    downcase: (text) => text.toLowerCase(),
    capitalize: (text) => text.charAt(0).toUpperCase() + text.slice(1),
    trim: (text) => text.trim(),
    // For a link: `fill` leaves the value as it is there, which can change where the link leads.
    raw: (text) => text,
}

/** @typedef {{ hole: string, modifiers: string[], path?: string, question?: string, type?: string, words?: string, offset?: string, format?: string, mistake?: string }} Hole */

/**
 * Reads what is between `${` and `}`.
 * @param {string} inside
 * @returns {Hole | null} Null for what is not the launcher's, such as the shell's `${NAME:-x}`
 */
function parseHole(inside) {
    const hole = `\${${inside}}`
    const modifiers = []
    let rest = inside
    for (;;) {
        const [, before, name] = /^(.*):\/([a-z]+)$/s.exec(rest) ?? []
        if (!name || !Object.hasOwn(MODIFIERS, name)) break
        modifiers.unshift(name)
        rest = before
    }
    const [, type, words] = /^(input|pick):(.*)$/s.exec(rest) ?? []
    if (type) return { hole, modifiers, type, words, question: `\${${rest}}` }
    const [, unknown] = /^(?:[\w.]+|date[+-].*|date:.*):\/([A-Za-z]+)$/.exec(rest) ?? []
    if (unknown) return { hole, modifiers, mistake: `There is no /${unknown} for ${hole}; there are ${Object.keys(MODIFIERS).map((name) => `/${name}`).join(", ")}` }
    if (/^[\w.]+$/.test(rest)) return { hole, modifiers, path: rest }
    // `${date:0:4}` and `${date:-none}` are the shell's own, about a variable of that name.
    const [isDate, offset, format] = /^date((?:[+-]\d+[A-Za-z]+)*)(?::(?![-+=?#\d])(.+))?$/.exec(rest) ?? []
    return isDate ? { hole, modifiers, offset, format } : null
}

/** @returns {Hole[]} */
const holesOf = (text) => [...text.matchAll(HOLE)].flatMap(([, inside]) => parseHole(inside) ?? [])

const pad = (number, length = 2) => String(number).padStart(length, "0")
const named = (options) => (at) => at.toLocaleDateString(undefined, options)

// The letters of Day.js and Moment. Names are in the language of the Mac.
/** @type {Record<string, (at: Date) => string>} */
const DATE_PARTS = {
    YYYY: (at) => pad(at.getFullYear(), 4), YY: (at) => pad(at.getFullYear() % 100),
    MMMM: named({ month: "long" }), MMM: named({ month: "short" }), MM: (at) => pad(at.getMonth() + 1), M: (at) => String(at.getMonth() + 1),
    DD: (at) => pad(at.getDate()), D: (at) => String(at.getDate()),
    dddd: named({ weekday: "long" }), ddd: named({ weekday: "short" }),
    HH: (at) => pad(at.getHours()), H: (at) => String(at.getHours()),
    hh: (at) => pad(at.getHours() % 12 || 12), h: (at) => String(at.getHours() % 12 || 12),
    mm: (at) => pad(at.getMinutes()), ss: (at) => pad(at.getSeconds()), A: (at) => at.getHours() < 12 ? "AM" : "PM",
}
const DATE_PART = new RegExp(`\\[([^\\]]*)\\]|${Object.keys(DATE_PARTS).join("|")}`, "g")

// The last day of a shorter month stands for a day that it does not have.
function addMonths(at, count) {
    const day = at.getDate()
    at.setDate(1)
    at.setMonth(at.getMonth() + count)
    at.setDate(Math.min(day, new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()))
}

/** @type {Record<string, (at: Date, count: number) => void>} */
const DATE_UNITS = {
    y: (at, count) => addMonths(at, 12 * count), M: addMonths,
    w: (at, count) => { at.setDate(at.getDate() + 7 * count) }, d: (at, count) => { at.setDate(at.getDate() + count) },
    h: (at, count) => { at.setTime(at.getTime() + count * 3600000) }, m: (at, count) => { at.setTime(at.getTime() + count * 60000) },
}

/**
 * Writes a date.
 * @param {Date} now
 * @param {string} [offset] Steps from now, such as `+1M-2d`, taken in their order
 * @param {string} [format] The parts as letters; what is in `[]` stays as it is
 * @returns {string}
 */
function dateText(now, offset = "", format = "YYYY-MM-DD") {
    const at = new Date(now)
    for (const [step, count, unit] of offset.matchAll(/([+-]\d+)([A-Za-z]+)/g)) {
        if (!Object.hasOwn(DATE_UNITS, unit)) throw new Error(`The date cannot move by ${step}; the units are ${Object.keys(DATE_UNITS).join(", ")}`)
        DATE_UNITS[unit](at, Number(count))
    }
    return format.replace(DATE_PART, (part, text) => text ?? DATE_PARTS[part](at))
}

/** The questions of a text, each once. The name of one is its hole, without modifiers. */
const questionsOf = (text) => [...new Map(holesOf(text).flatMap(({ question: name, type, words = "" }) => !name ? [] : [
    [name, type === "pick" ? { name, placeholder: "Which one", options: words.split(",").map((word) => word.trim()) } : { name, placeholder: words || "Text" }]])).values()]

// An item, such as the selected text or the page in front, stands for its text or address.
const textOf = (value) => typeof value === "object" && value !== null ? value.text ?? value.url ?? value.path ?? value : value

/** Thrown when the person leaves a question: nothing is to run then. */
class Left extends Error {}

/**
 * Fills the holes of a text. The values are read before the first question, since a question
 * opens the launcher and changes what is in front.
 * @param {string} text
 * @param {(key: string) => any} read Gives the value of a key, or a promise of it
 * @param {(value: string) => string} [escape] How a value is written into the text. `/raw` undoes only that of a link
 * @param {(questions: { name: string, placeholder: string, options?: string[] }[]) => Promise<Record<string, any> | undefined>} [ask]
 * @returns {Promise<string>} A modifier changes a value before `escape`. A key with no value leaves nothing, written with `escape` too; the
 *   parts of a list are written one by one, with a space between
 */
async function fill(text, read, escape = String, ask) {
    const now = new Date()
    const values = new Map()
    for (const { hole, modifiers, path, mistake } of holesOf(text)) {
        if (mistake) throw new Error(mistake)
        if (modifiers.includes("raw") && ![String, encodeURIComponent].includes(escape)) throw new Error(`/raw works only in a link, and not in ${hole} of a command line or a script`)
        const key = path?.split(".")[0]
        if (key && !values.has(key)) values.set(key, await read(key))
    }
    const questions = questionsOf(text)
    const answers = questions.length ? await ask?.(questions) : {}
    if (!answers) throw new Left("no answer")
    /** @param {Hole} hole */
    const valueOf = ({ path, question, offset, format }) => {
        if (question) return answers[question]
        if (!path) return dateText(now, offset, format)
        const [key, ...fields] = path.split(".")
        let value = values.get(key)
        for (const field of fields) value = value?.[field]
        // A part of an action or a context key of the person's own can have that name.
        return value ?? (path === "date" ? dateText(now) : "")
    }
    return text.replace(HOLE, (whole, inside) => {
        const hole = parseHole(inside)
        if (!hole) return whole
        // Changed first and escaped last, so that no modifier can undo what the escape did.
        const write = hole.modifiers.includes("raw") ? String : escape
        const written = (each) => write(hole.modifiers.reduce((changed, name) => MODIFIERS[name](changed), String(textOf(each) ?? "")))
        const value = valueOf(hole)
        return Array.isArray(value) ? value.map(written).join(" ") : written(value)
    })
}

/**
 * Finds the holes of a command line and where each stands: `bare`, in `double` or `single` quotes of
 * the person's own, or at no place (`none`) where a value could be written so that it stays a text.
 * @param {string} line
 * @param {(inside: string) => boolean} isHole Whether a `${…}` is one, and not the shell's own
 * @returns {{ start: number, length: number, inside: string, place: "bare" | "double" | "single" | "none" }[]}
 */
function placesIn(line, isHole) {
    const places = []
    const allIn = (text, start, place) => {
        for (const found of text.matchAll(HOLE)) if (isHole(found[1])) places.push({ start: start + found.index, length: found[0].length, inside: found[1], place })
    }
    // What is open: `"`, a backtick, `(` for a command, `{` for a variable and `m` for a sum.
    const open = []
    /** @type {string[]} The ends of the here-documents that start on the next line */
    let documents = []
    for (let i = 0; i < line.length;) {
        const top = open.at(-1)
        const rest = line.slice(i)
        const [whole, inside] = /^\$\{((?:input|pick):[^}]*|[^{}$]*)\}/.exec(rest) ?? []
        if (whole && isHole(inside)) {
            places.push({ start: i, length: whole.length, inside, place: open.includes("`") ? "none" : !top || top === "(" ? "bare" : top === '"' ? "double" : "none" })
            i += whole.length
            continue
        }
        const opens = /^(?:\$?\(\(|\$\(|\$\{)/.exec(rest)?.[0]
        if (rest[0] === "\\") i += 2
        else if (opens && (opens[0] === "$" || top !== '"')) { open.push(...opens.endsWith("((") ? ["m", "m"] : [opens === "$(" ? "(" : "{"]); i += opens.length }
        else if (rest[0] === "`") { if (top === "`") open.pop(); else open.push("`"); i++ }
        else if (top === '"') { if (rest[0] === '"') open.pop(); i++ }
        else if (top === "{") { if (rest[0] === "}") open.pop(); i++ }
        else if (rest[0] === '"') { open.push('"'); i++ }
        else if (rest[0] === "'") {
            const isPlain = line[i - 1] !== "$"
            const quoted = (isPlain ? /^'[^']*'?/ : /^'(?:[^'\\]|\\.)*'?/s).exec(rest)?.[0] ?? "'"
            allIn(quoted, i, isPlain && !open.includes("`") ? "single" : "none")
            i += quoted.length
        } else if (rest[0] === "(") { open.push(top === "m" ? "m" : "("); i++ }
        else if (rest[0] === ")") { if (top === "(" || top === "m") open.pop(); i++ }
        else if (rest[0] === "#" && /^$|[\s;|&()]/.test(line[i - 1] ?? "")) {
            const comment = /^.*/.exec(rest)?.[0] ?? ""
            allIn(comment, i, "none")
            i += comment.length
        } else if (rest.startsWith("<<<")) i += 3
        else if (rest.startsWith("<<") && top !== "m") {
            const [start, end] = /^<<-?[ \t]*([^\s;|&<>()]+)/.exec(rest) ?? ["<<", ""]
            allIn(start, i, "none")
            documents.push(end.replace(/["'\\]/g, ""))
            i += start.length
        } else if (rest[0] === "\n" && documents.length) {
            const lines = rest.slice(1).split("\n")
            let count = 0
            for (const end of documents) {
                const length = lines.slice(count).findIndex((each) => each.replace(/^\t+/, "") === end)
                count = length < 0 ? lines.length : count + length + 1
            }
            documents = []
            const body = lines.slice(0, count).join("\n")
            allIn(body, i + 1, "none")
            i += 1 + body.length
        } else i++
    }
    return places
}

/**
 * Finds a hole where one quoted word would not stay one word: inside quotes of the person's own it
 * would end them, and the shell would run what the value says.
 * @param {string} line A command line
 * @returns {string | null} The hole, or null when each is at a place of its own
 */
function misplacedHole(line) {
    const found = placesIn(line, (inside) => parseHole(inside) !== null).find(({ place }) => place !== "bare")
    return found ? `\${${found.inside}}` : null
}

/**
 * Fills a command line whose holes may also stand in quotes, as in VS Code's tasks. A value always
 * stays a text: in quotes it ends them, stands in its own, and opens them again.
 * @param {string} line
 * @param {(inside: string) => string | undefined} valueOf Nothing for what is the shell's own
 * @returns {string}
 */
function fillPlaces(line, valueOf) {
    let filled = ""
    let end = 0
    for (const { start, length, inside, place } of placesIn(line, (name) => valueOf(name) !== undefined)) {
        if (place === "none") throw new Error(`\${${inside}} cannot stand in backticks, a comment, a sum or a here-document of a command line, as its text could run there`)
        const value = String(valueOf(inside))
        const quote = { bare: "", double: '"', single: "'" }[place]
        const isPlain = place === "bare" && /^[\w@%+:,./-][\w@%+=:,./-]*$/.test(value)
        filled += line.slice(end, start) + (isPlain ? value : quote + shellQuote(value) + quote)
        end = start + length
    }
    return filled + line.slice(end)
}

/**
 * Fills a command line for the shell, each value as one quoted word.
 * @param {string} line
 * @param {(key: string) => any} read
 * @param {(questions: any[]) => Promise<Record<string, any> | undefined>} [ask]
 */
async function fillShell(line, read, ask) {
    const hole = misplacedHole(line)
    if (hole) throw new Error(`Take ${hole} out of the quotes of the command line. It becomes one quoted word by itself, and inside quotes, backticks, a comment, a sum or a here-document it could run as a command`)
    return fill(line, read, shellQuote, ask)
}

// Without a form: first whether the suggested text, or nothing, is right.
async function askOptional(cl, placeholder, value = "") {
    const isOther = await cl.executeCommand("quickOpen.input", { placeholder, options: [{ label: value || "Leave it empty", value: false }, { label: "Another text…", value: true }] })
    return isOther ? cl.executeCommand("quickOpen.input", { placeholder }) : isOther === false ? value : undefined
}

/** Asks one question after the other in the launcher. Nothing when one was left. */
async function askEach(cl, questions) {
    const answers = {}
    for (const { name, placeholder, options, value, optional } of questions) {
        // The launcher's field takes no empty text and suggests none.
        if (!options && (optional || value !== undefined)) {
            const given = await askOptional(cl, placeholder, value)
            if (given === undefined) return undefined
            answers[name] = given
            continue
        }
        const answer = await cl.executeCommand("quickOpen.input", { placeholder, options })
        if (answer === undefined || answer === null) return undefined
        answers[name] = answer
    }
    return answers
}

/**
 * What asks, for `fill`: the launcher for one answer, a form for more, and for one that may stay empty or has a
 * suggested `value`.
 * @param {any} cl
 * @param {string} [title] What the form is for
 */
const asker = (cl, title) => (questions) => (questions.length > 1 || questions.some(({ value, optional }) => optional || value !== undefined)) && cl.getCommands().some((command) => command.id === "form.open")
    ? cl.executeCommand("form.open", { title, fields: questions }) : askEach(cl, questions)

/** The context keys a text names. */
const keysOf = (text) => [...new Set(holesOf(text).flatMap(({ path }) => path && path !== "date" ? [path.split(".")[0]] : []))]

/** Whether there is anything to fill in a text. */
const hasHoles = (text) => holesOf(text).length > 0

/**
 * Fills a text that is of no use half filled, such as an address. Says so when a key has no value.
 * @param {any} cl
 * @param {any} ctx
 * @param {string} text
 * @param {{ what: string, title: string, escape?: (value: string) => string, values?: Record<string, any> }} options
 *   `what` names the text in the message, `title` the form for its questions
 * @returns {Promise<string | undefined>} Nothing when a value is missing or a question was left
 */
async function fillWhole(cl, ctx, text, { what, title, escape, values = {} }) {
    const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
    for (const key of keysOf(text)) {
        if ((textOf(await read(key)) ?? "") === "") { cl.alert(`There is no ${key} now, which the ${what} needs`); return undefined }
    }
    try {
        return await fill(text, read, escape, asker(cl, title))
    } catch (error) {
        if (error instanceof Left) return undefined
        throw error
    }
}

// These fill `cmd` and `script` themselves, each value written so that it stays one word.
const FILLS = ["shell.run", "applescript.run"]

function textsIn(value) {
    if (typeof value === "string") return [value]
    return typeof value === "object" && value !== null ? Object.values(value).flatMap(textsIn) : []
}

async function filledIn(value, read, ask) {
    if (typeof value === "string") return fill(value, read, String, ask)
    if (Array.isArray(value)) return Promise.all(value.map((each) => filledIn(each, read, ask)))
    if (typeof value !== "object" || value === null) return value
    const parts = []
    // A command line in another command's arguments is filled as one for the shell.
    for (const [key, each] of Object.entries(value)) parts.push([key, key === "cmd" && typeof each === "string" ? await fillShell(each, read, ask) : await filledIn(each, read, ask)])
    return Object.fromEntries(parts)
}

/**
 * Fills the arguments that a person wrote for a command.
 * @param {string} command Its id
 * @param {Record<string, any>} args
 * @param {Record<string, any>} values What `${key}` stands for
 * @param {(key: string) => any} read Reads one of `values`, or a context key
 * @param {ReturnType<typeof asker>} [ask] Gets all their questions at once
 */
async function fillArgs(command, args, values, read, ask) {
    if (FILLS.includes(command)) return { ...args, values }
    const all = textsIn(args).join("\n")
    const questions = questionsOf(all)
    if (!questions.length) return filledIn(args, read)
    const known = new Map()
    for (const key of keysOf(all)) known.set(key, await read(key))
    const answers = await ask?.(questions)
    if (!answers) throw new Left("no answer")
    return filledIn(args, (key) => known.get(key), async () => answers)
}

module.exports = { fillArgs, fill, fillShell, fillWhole, asker, askEach, questionsOf, keysOf, hasHoles, dateText, misplacedHole, fillPlaces, Left, shellQuote, appleScriptString }
