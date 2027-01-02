// Snippets in VS Code's form: reading a file of them, the syntax of a body, what it asks for, and
// its text. Nothing is read from the screen or pasted here. Checked against VS Code 1.151.

"use strict"

const { dateText, hasHoles } = require("./fill.js")

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isTextOrLines = (value) => typeof value === "string" || (Array.isArray(value) && value.every((each) => typeof each === "string"))
const lines = (value) => [].concat(value ?? []).join("\n")

// What a file in front or a picked one answers.
const FILE = ["TM_FILENAME", "TM_FILENAME_BASE", "TM_DIRECTORY", "TM_DIRECTORY_BASE", "TM_FILEPATH"]
// Only an editor knows these.
const EDITOR = ["TM_CURRENT_LINE", "TM_CURRENT_WORD", "TM_LINE_INDEX", "TM_LINE_NUMBER", "CURSOR_INDEX", "CURSOR_NUMBER", "RELATIVE_FILEPATH", "BLOCK_COMMENT_START", "BLOCK_COMMENT_END", "LINE_COMMENT", "WORKSPACE_NAME", "WORKSPACE_FOLDER"]
// An editor knows these, and the launcher does for a snippet of a project.
const PROJECT = ["WORKSPACE_NAME", "WORKSPACE_FOLDER"]
const DATES = {
    CURRENT_YEAR: "YYYY", CURRENT_YEAR_SHORT: "YY", CURRENT_MONTH: "MM", CURRENT_DATE: "DD", CURRENT_HOUR: "HH", CURRENT_MINUTE: "mm", CURRENT_SECOND: "ss",
    CURRENT_DAY_NAME: "dddd", CURRENT_DAY_NAME_SHORT: "ddd", CURRENT_MONTH_NAME: "MMMM", CURRENT_MONTH_NAME_SHORT: "MMM",
}
const two = (number) => String(number).padStart(2, "0")
const randomOf = (random, base) => random().toString(base).slice(2).padEnd(6, "0").slice(-6)
const OTHERS = {
    CURRENT_MILLISECOND: (now) => String(now.getMilliseconds()).padStart(3, "0"),
    CURRENT_SECONDS_UNIX: (now) => String(Math.floor(now.getTime() / 1000)),
    CURRENT_MILLISECONDS_UNIX: (now) => String(now.getTime()),
    CURRENT_TIMEZONE_OFFSET: (now) => { const east = -now.getTimezoneOffset(); return `${east < 0 ? "-" : "+"}${two(Math.floor(Math.abs(east) / 60))}:${two(Math.abs(east) % 60)}` },
    CURRENT_TIMEZONE_NAME: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    RANDOM: (now, random) => randomOf(random, 10),
    RANDOM_HEX: (now, random) => randomOf(random, 16),
    UUID: (now, random) => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (sign) => (sign === "x" ? Math.floor(random() * 16) : 8 + Math.floor(random() * 4)).toString(16)),
}
const SELECTED = ["TM_SELECTED_TEXT", "SELECTION"]
const KNOWN = [...SELECTED, "CLIPBOARD", ...FILE, ...Object.keys(DATES), ...Object.keys(OTHERS)]

// ----- the syntax -----

/**
 * Reads a body. What does not read as a gap or a variable is text, as in VS Code.
 * @param {string} body
 * @returns {any[]} `{ text }`, `{ gap, children, choices, transform }` and `{ name, children, transform }`
 */
function parse(body) {
    let at = 0

    // Text up to one of `ends`, with the gaps in it. Nothing when it does not end.
    function nodesUntil(end) {
        const nodes = []
        let text = ""
        const keep = () => { if (text) nodes.push({ text }); text = "" }
        while (at < body.length) {
            const sign = body[at]
            if (sign === end) { keep(); return nodes }
            if (sign === "\\" && "$}\\".includes(body[at + 1] ?? " ")) { text += body[at + 1]; at += 2; continue }
            const node = sign === "$" ? dollar() : null
            if (node) { keep(); nodes.push(node) } else { text += sign; at++ }
        }
        if (end !== undefined) return null
        keep()
        return nodes
    }

    // Reads up to an unescaped sign, and gives the text with its escapes as they are.
    function rawUntil(end) {
        const start = at
        while (at < body.length && body[at] !== end) at += body[at] === "\\" ? 2 : 1
        return at < body.length ? body.slice(start, at) : null
    }

    function dollar() {
        const start = at
        const short = /^\$(?:(\d+)|([A-Za-z_]\w*))/.exec(body.slice(at))
        if (short) { at += short[0].length; return short[1] ? { gap: Number(short[1]) } : { name: short[2] } }
        // A date in another form, or another day, is ours: VS Code knows no variable `date`.
        const date = /^\$\{date(?:[+-][^{}$]*|:[^{}$]*)?\}/.exec(body.slice(at))?.[0]
        if (date && hasHoles(date)) { at += date.length; return { date } }
        const long = /^\$\{(?:(\d+)|([A-Za-z_]\w*))/.exec(body.slice(at))
        if (!long) return null
        at += long[0].length
        const node = long[1] ? { gap: Number(long[1]) } : { name: long[2] }
        const rest = after(node)
        if (!rest) at = start
        return rest
    }

    function after(node) {
        const sign = body[at++]
        if (sign === "}") return node
        if (sign === ":") {
            const children = nodesUntil("}")
            at++
            return children && { ...node, children }
        }
        if (sign === "|" && node.gap !== undefined) {
            const raw = rawUntil("|")
            at++
            if (raw === null || body[at++] !== "}") return null
            return { ...node, choices: (raw.match(/(?:\\[^]|[^\\,])+/g) ?? [""]).map((each) => each.replace(/\\([,|\\])/g, "$1")) }
        }
        if (sign === "/") {
            const pattern = rawUntil("/")
            at++
            const format = pattern === null ? null : formatUntil()
            at++
            const flags = format && /^[a-z]*\}/.exec(body.slice(at))?.[0]
            if (!flags) return null
            at += flags.length
            try {
                return { ...node, transform: { pattern: new RegExp(String(pattern).replace(/\\\//g, "/"), flags.slice(0, -1)), format } }
            } catch {
                return null
            }
        }
        return null
    }

    // The part between the last two slashes: text and groups.
    function formatUntil() {
        const parts = []
        while (at < body.length && body[at] !== "/") {
            const rest = body.slice(at)
            const escaped = /^\\([$}\\/])/.exec(rest)
            const short = /^\$(\d+)|^\$\{(\d+)\}/.exec(rest)
            const named = /^\$\{(\d+):\/([a-z]+)\}/.exec(rest)
            const either = /^\$\{(\d+):([+?-]?)((?:\\[^]|[^\\}])*)\}/.exec(rest)
            const [whole] = escaped ?? short ?? named ?? either ?? [body[at]]
            at += whole.length
            if (escaped) parts.push(escaped[1])
            else if (short) parts.push({ group: Number(short[1] ?? short[2]) })
            else if (named) parts.push({ group: Number(named[1]), change: named[2] })
            else if (either) {
                const [, group, how, text] = either
                const plain = (value) => value.replace(/\\([^])/g, "$1")
                const [, first, second] = how === "?" ? /^((?:\\[^]|[^\\:])*):?([^]*)$/.exec(text) ?? [] : []
                parts.push({ group: Number(group), ...(how === "+" ? { yes: plain(text) } : how === "?" ? { yes: plain(first ?? ""), no: plain(second ?? "") } : { no: plain(text) }) })
            } else parts.push(whole)
        }
        return at < body.length ? parts : null
    }

    return nodesUntil(undefined) ?? []
}

// ----- changes -----

const words = (text) => text.match(/[\p{L}0-9]+/gu)
const upperFirst = (text) => text.charAt(0).toUpperCase() + text.slice(1)
function kebab(text) {
    const bare = text.trim().replace(/^_+|_+$/g, "")
    if (!words(text)) return text
    const parts = bare.match(/\p{Lu}{2,}(?=\p{Lu}\p{Ll}+[0-9]*|[\s_-]|$)|\p{Lu}?\p{Ll}+[0-9]*|\p{Lu}(?=\p{Lu}\p{Ll})|\p{Lu}(?=[\s_-]|$)|[0-9]+/gu)
    return (parts ?? bare.split(/[\s_-]+/).filter(Boolean)).map((part) => part.toLowerCase()).join("-")
}
const CHANGES = {
    upcase: (text) => text.toLocaleUpperCase(), downcase: (text) => text.toLocaleLowerCase(), capitalize: upperFirst,
    pascalcase: (text) => words(text)?.map(upperFirst).join("") ?? text,
    camelcase: (text) => words(text)?.map((word, index) => index ? upperFirst(word) : word.charAt(0).toLowerCase() + word.slice(1)).join("") ?? text,
    kebabcase: kebab, snakecase: (text) => text.replace(/(\p{Ll})(\p{Lu})/gu, "$1_$2").replace(/[\s-]+/g, "_").toLowerCase(),
}

function changed(value, { pattern, format }) {
    const made = (groups) => format.map((part) => {
        if (typeof part === "string") return part
        const { group, change, yes, no } = part
        const found = groups[group] ?? ""
        if (change) return (CHANGES[change] ?? String)(found)
        return found ? yes ?? found : no ?? ""
    }).join("")
    let isFound = false
    const text = value.replace(pattern, (...all) => { isFound = true; return made(all.slice(0, all.findIndex((each) => typeof each === "number"))) })
    // What is there for "not found" counts also when nothing of it is found.
    return !isFound && format.some((part) => part.no) ? made([]) : text
}

// ----- what a body needs, and its text -----

function everyNode(nodes, visit) {
    for (const node of nodes) { visit(node); everyNode(node.children ?? [], visit) }
}

/** The variables of a body, each once. */
function namesOf(nodes) {
    const names = new Set()
    everyNode(nodes, ({ name }) => { if (name) names.add(name) })
    return [...names]
}

/** Variables that only an editor knows and that have nothing to stand in for them. */
function missingOf(nodes) {
    const missing = []
    everyNode(nodes, ({ name, children }) => { if (EDITOR.includes(name) && !children) missing.push(name) })
    return [...new Set(missing)]
}

/**
 * The value of a variable that needs no screen.
 * @returns {string | undefined}
 */
function valueOf(name, { now, random = Math.random, file }) {
    if (DATES[name]) return dateText(now, "", DATES[name])
    if (OTHERS[name]) return OTHERS[name](now, random)
    if (!FILE.includes(name) || !file) return undefined
    const folder = file.slice(0, file.lastIndexOf("/")) || "/"
    const last = (path) => path.slice(path.lastIndexOf("/") + 1)
    const dot = last(file).lastIndexOf(".")
    return { TM_FILENAME: last(file), TM_FILENAME_BASE: dot <= 0 ? last(file) : last(file).slice(0, dot), TM_DIRECTORY: folder, TM_DIRECTORY_BASE: last(folder), TM_FILEPATH: file }[name]
}

/**
 * The text of a body.
 * @param {any[]} nodes
 * @param {Map<string, string>} values By the name of a variable, and by the text of a date
 * @param {Record<string, string>} [answers] By the number of a gap; without them a gap has its default
 * @returns {{ text: string, cursor: number | null }} `cursor` is where `$0` is, counted in the text
 */
function textOf(nodes, values, answers = {}) {
    // The default of a gap counts wherever the gap is.
    const defaults = new Map()
    everyNode(nodes, (node) => { if (node.gap !== undefined && (node.children || node.choices) && !defaults.has(node.gap)) defaults.set(node.gap, node) })
    let cursor = null
    const open = new Set()
    const gapText = (gap) => {
        const node = defaults.get(gap)
        if (Object.hasOwn(answers, gap)) return answers[gap]
        if (!node || open.has(gap)) return ""
        open.add(gap)
        const text = node.choices ? node.choices[0] : written(node.children)
        open.delete(gap)
        return text
    }
    function written(list, isOuter = false) {
        let text = ""
        for (const node of list) {
            let part
            if (node.text !== undefined) part = node.text
            else if (node.date) part = values.get(node.date) ?? ""
            else if (node.gap !== undefined) part = gapText(node.gap)
            else part = values.get(node.name) || (node.children ? written(node.children) : "")
            text += node.transform ? changed(part, node.transform) : part
            if (isOuter && node.gap === 0 && cursor === null) cursor = text.length
        }
        return text
    }
    const text = written(nodes, true)
    return { text, cursor }
}

/**
 * The questions for the gaps of a body, in their order, as `asker` of `lib/fill.js` takes them.
 * One that stands only in the default of another is not asked by itself.
 */
function questionsOf(nodes, values) {
    const gaps = new Map()
    const inner = new Map()
    const note = (into) => (node) => { if (node.gap && (!into.has(node.gap) || (!into.get(node.gap).children && !into.get(node.gap).choices))) into.set(node.gap, node) }
    const outer = (list) => { for (const node of list) { note(gaps)(node); if (node.gap === undefined) outer(node.children ?? []) } }
    outer(nodes)
    everyNode(nodes, note(inner))
    return [...gaps.keys()].sort((a, b) => a - b).map((gap) => {
        const { children, choices } = inner.get(gap)
        const name = String(gap)
        if (choices) return { name, placeholder: "Which one", options: choices }
        const suggested = children ? textOf(children, values).text : undefined
        return { name, placeholder: suggested?.trim().split("\n")[0] || `Text ${gap}`, optional: true, ...(suggested ? { value: suggested } : {}) }
    })
}

// ----- files -----

const FIELDS = ["prefix", "body", "description", "scope", "isFileTemplate", "include", "exclude"]

function mistakeIn(entry) {
    if (!isObject(entry)) return "is not an object"
    const strange = Object.keys(entry).find((field) => !FIELDS.includes(field))
    if (strange) return `has the field "${strange}", which is not known here`
    if (!isTextOrLines(entry.body) || !lines(entry.body)) return "has no body"
    const wrong = ["prefix", "description", "include", "exclude"].find((field) => entry[field] !== undefined && !isTextOrLines(entry[field]))
    return wrong ? `has a ${wrong} that is not a text` : null
}

/**
 * Reads the value of a file of snippets.
 * @param {any} value
 * @param {string} [language] For a file that is for one language
 * @param {boolean} [isOfProject] Whether the project it is for is known
 * @returns {{ snippets: any[], mistakes: string[] }} A snippet has `wrong`, why it cannot be used or null, and
 *   `unused`, its fields without effect
 */
function readSnippets(value, language, isOfProject = false) {
    if (value === undefined || value === null) return { snippets: [], mistakes: [] }
    if (!isObject(value)) return { snippets: [], mistakes: ["is no object"] }
    const snippets = Object.entries(value).map(([name, entry]) => {
        const wrong = mistakeIn(entry)
        if (wrong) return { name, wrong, unused: [], prefixes: [], nodes: [] }
        const nodes = parse(lines(entry.body))
        const missing = missingOf(nodes).filter((name) => !(isOfProject && PROJECT.includes(name)))
        const needsFile = namesOf(nodes).some((each) => FILE.includes(each))
        return {
            name, nodes, needsFile, body: lines(entry.body), description: lines(entry.description).trim(),
            prefixes: [].concat(entry.prefix ?? []).filter(Boolean), language: entry.scope || language,
            include: [].concat(entry.include ?? []), exclude: [].concat(entry.exclude ?? []),
            wrong: missing.length ? `uses ${missing.join(", ")}, which only an editor knows` : null,
            unused: [...(entry.isFileTemplate ? ["isFileTemplate"] : []), ...(needsFile ? [] : ["include", "exclude"].filter((field) => entry[field] !== undefined))],
        }
    })
    return { snippets, mistakes: [] }
}

/** Whether a path fits a pattern of VS Code: one without a slash is about the name alone. */
function fitsPattern(pattern, path) {
    const source = pattern.replace(/\*\*\/|\*\*|\*|\?|\{[^{}]*\}|\[[^\]]*\]|[^]/g, (part) => {
        if (part === "**/") return "(?:.*/)?"
        if (part === "**") return ".*"
        if (part === "*") return "[^/]*"
        if (part === "?") return "[^/]"
        if (part.length > 1 && part[0] === "[") return part.replace(/^\[!/, "[^").replace(/\\/g, "\\\\")
        if (part.length > 1) return `(?:${part.slice(1, -1).split(",").map((each) => each.replace(/[.+^$()|[\]\\?{}]/g, "\\$&").replace(/\*/g, "[^/]*")).join("|")})`
        return part.replace(/[.+^$()|[\]\\{}]/, "\\$&")
    })
    return new RegExp(`^${source}$`).test(pattern.includes("/") ? path : path.slice(path.lastIndexOf("/") + 1))
}

/** Whether a snippet is for a file, by its `include` and `exclude`. */
const isFor = ({ include, exclude }, path) => (!include.length || include.some((each) => fitsPattern(each, path))) && !exclude.some((each) => fitsPattern(each, path))

module.exports = { PROJECT, parse, readSnippets, namesOf, questionsOf, textOf, valueOf, isFor, everyNode, KNOWN, EDITOR, SELECTED }
