// Reading settings.json and keybindings.json: VS Code's shapes, checked against what the
// plugins declare. A mistake is a problem with the file's name, never an exception.

"use strict"

const jsonc = require("../lib/jsonc.js")
const when = require("./when.js")

/** @typedef {{ source: string, message: string }} Problem */
/** @typedef {{ type?: string | string[], items?: any, default?: any, enum?: any[], description?: string, properties?: Record<string, any>, additionalProperties?: any, format?: string, minimum?: number, exclusiveMinimum?: number, maximum?: number }} SettingDeclaration */
/**
 * @typedef {object} Keybinding
 * @property {string} key The chord as written
 * @property {string} chord The chord in one spelling, modifiers in a fixed order
 * @property {string} command
 * @property {any} [args]
 * @property {string} [when]
 * @property {boolean} [global]
 * @property {string} source Where the entry was written
 */

const MODIFIERS = ["ctrl", "alt", "shift", "cmd"]
const ALIASES = { control: "ctrl", option: "alt", opt: "alt", command: "cmd", meta: "cmd", return: "enter", esc: "escape" }
// Keys the search field needs to edit text. A hotkey takes a key before the field sees it.
const EDITING = new Set(["space", "backspace", "delete", "left", "right", "home", "end",
    "cmd+a", "cmd+c", "cmd+v", "cmd+x", "cmd+z", "shift+cmd+z"])

/**
 * Writes a chord in one spelling: lower case, modifiers as ctrl, alt, shift, cmd in that order.
 * @param {string} key A chord such as `cmd+shift+p` or `hyper+space`
 * @returns {string | null} The chord, or null when it does not read
 */
function normalizeChord(key) {
    if (typeof key !== "string" || key.trim() === "") return null
    // A `+` key is written last: `cmd++`.
    const text = key.trim().toLowerCase()
    const parts = text.endsWith("++") ? [...text.slice(0, -2).split("+"), "+"] : text === "+" ? ["+"] : text.split("+")
    const mods = new Set()
    let main = null
    for (const raw of parts) {
        const part = ALIASES[raw.trim()] ?? raw.trim()
        if (part === "hyper") MODIFIERS.forEach((m) => mods.add(m))
        else if (MODIFIERS.includes(part)) mods.add(part)
        else if (main === null && part !== "") main = part
        else return null
    }
    if (main === null) return null
    return [...MODIFIERS.filter((m) => mods.has(m)), main].join("+")
}

/**
 * Writes a key of keybindings.json in one spelling. It is a chord, or a chord and the letters
 * or digits pressed after it, with a space between them: `ctrl+alt+k m p`.
 * @param {string} key
 * @returns {string | null} The key, or null when it does not read
 */
function normalizeKey(key) {
    if (typeof key !== "string") return null
    const [first, ...then] = key.trim().replace(/\s*\+\s*/g, "+").split(/\s+/)
    const chord = normalizeChord(first)
    if (chord === null || !then.every((step) => /^[a-z0-9]$/i.test(step))) return null
    return [chord, ...then.map((step) => step.toLowerCase())].join(" ")
}

/**
 * Says whether a chord is one the search field needs.
 * @param {string} chord A chord from `normalizeChord`
 * @returns {boolean}
 */
function editsText(chord) {
    if (EDITING.has(chord)) return true
    const parts = chord.split("+")
    const main = parts[parts.length - 1]
    const mods = parts.slice(0, -1)
    // A typed character, alone or with shift.
    return main.length === 1 && mods.every((m) => m === "shift")
}

/**
 * Checks a value against a declared type and its limits.
 * @param {any} value
 * @param {SettingDeclaration} declaration
 * @returns {string | null} What is wrong, or null
 */
function checkValue(value, declaration) {
    const actual = Array.isArray(value) ? "array" : value === null ? "null" : typeof value
    if (declaration.type && ![declaration.type].flat().includes(actual)) return `must be ${[declaration.type].flat().join(" or ")}, not ${actual}`
    if (declaration.enum && !declaration.enum.includes(value)) {
        return `must be one of ${declaration.enum.map((v) => JSON.stringify(v)).join(", ")}`
    }
    if (declaration.format === "color-hex" && !/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return "must be a colour such as #FF9500 or #FF950080"
    if (value < declaration.minimum || value <= declaration.exclusiveMinimum) return "is too small"
    if (value > declaration.maximum) return "is too large"
    return null
}

// Between two groups of a list of commands.
const LINE = "-"
const isCommand = (declaration) => declaration?.format === "command"

/**
 * Finds what is wrong with the commands a setting names. A setting holds commands when it, or its
 * `items`, says `format: "command"`: a command's id, or `{ command, args, title }`.
 * @param {string} key
 * @param {any} value
 * @param {SettingDeclaration} declaration
 * @param {(id: string) => boolean} exists
 * @returns {string[]}
 */
function commandMistakes(key, value, declaration, exists) {
    const mistake = (entry, where) => {
        const id = entry?.command ?? entry
        if (typeof id !== "string" || id.trim() === "") return [`${where}: must be a command's id`]
        return exists(id) ? [] : [`${where}: there is no command "${id}"`]
    }
    if (isCommand(declaration)) return mistake(value, key)
    if (!isCommand(declaration.items)) return []
    return value.flatMap((entry, index) => entry === LINE && declaration.items.lines ? [] : mistake(entry, `${key}, entry ${index + 1}`))
}

/**
 * A declaration for an editor, with the ids where it takes a command.
 * @param {SettingDeclaration} declaration
 * @param {string[]} ids
 * @returns {SettingDeclaration}
 */
function withCommandIds(declaration, ids) {
    if (isCommand(declaration)) return { ...declaration, enum: ids }
    if (!isCommand(declaration.items)) return declaration
    const { properties, lines } = declaration.items
    const id = { type: "string", enum: lines ? [LINE, ...ids] : ids }
    const object = { type: "object", required: ["command"], additionalProperties: false, properties: { ...properties, command: { type: "string", enum: ids } } }
    return { ...declaration, items: properties ? { anyOf: [id, object] } : id }
}

/**
 * Reads the text of settings.json.
 * @param {string | null} text The file's text; null for no file
 * @param {string} [source] The name problems carry
 * @returns {{ values: Record<string, any>, problems: Problem[] }}
 */
function readSettings(text, source = "settings.json") {
    if (text === null || text === undefined) return { values: {}, problems: [] }
    const { value, error } = jsonc.parse(text)
    if (error) return { values: {}, problems: [{ source, message: `does not parse: ${error}` }] }
    if (value === undefined) return { values: {}, problems: [] }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return { values: {}, problems: [{ source, message: "must hold one object" }] }
    }
    return { values: value, problems: [] }
}

/**
 * Checks settings against what is declared and returns the values that count.
 * @param {Record<string, any>} values What settings.json holds
 * @param {Record<string, SettingDeclaration>} declared Every declared key, as `<plugin>.<key>`
 * @param {string} [source]
 * @returns {{ values: Record<string, any>, problems: Problem[] }} Defaults, with valid values over them
 */
function resolveSettings(values, declared, source = "settings.json") {
    const problems = []
    const resolved = {}
    for (const [key, declaration] of Object.entries(declared)) {
        if ("default" in declaration) resolved[key] = declaration.default
    }
    for (const [key, value] of Object.entries(values)) {
        // Names the schema for an editor.
        if (key === "$schema") continue
        const declaration = declared[key]
        if (!declaration) {
            problems.push({ source, message: `"${key}" is not a setting` })
            continue
        }
        const wrong = checkValue(value, declaration)
        if (wrong) problems.push({ source, message: `"${key}" ${wrong}` })
        else resolved[key] = value
    }
    return { values: resolved, problems }
}

/**
 * Reads keybindings: a list of `{ key, command, args, when, global }`.
 * @param {string | any[] | null} input The text of keybindings.json, or a list already read
 * @param {string} source The name problems and entries carry
 * @returns {{ entries: Keybinding[], problems: Problem[] }}
 */
function readKeybindings(input, source) {
    if (input === null || input === undefined) return { entries: [], problems: [] }
    let list = input
    if (typeof input === "string") {
        const { value, error } = jsonc.parse(input)
        if (error) return { entries: [], problems: [{ source, message: `does not parse: ${error}` }] }
        list = value ?? []
    }
    if (!Array.isArray(list)) return { entries: [], problems: [{ source, message: "must hold one list" }] }
    const entries = []
    const problems = []
    list.forEach((entry, index) => {
        const where = `entry ${index + 1}`
        if (typeof entry !== "object" || entry === null) {
            problems.push({ source, message: `${where} must be an object` })
            return
        }
        if (typeof entry.command !== "string" || entry.command === "") {
            problems.push({ source, message: `${where} has no command` })
            return
        }
        const removal = entry.command.startsWith("-")
        const chord = entry.key === undefined && removal ? null : normalizeKey(entry.key)
        if (chord === null && !(removal && entry.key === undefined)) {
            problems.push({ source, message: `${where} (${entry.command}): the key ${JSON.stringify(entry.key)} does not read` })
            return
        }
        const [first, ...then] = chord?.split(" ") ?? []
        if (!removal && then.length && entry.global !== true) {
            problems.push({ source, message: `${where} (${entry.command}): several keys in a row need "global": true` })
            return
        }
        if (!removal && editsText(first)) {
            problems.push({ source, message: `${where} (${entry.command}): ${first} is a key the search field needs` })
            return
        }
        if (entry.when !== undefined) {
            const wrong = typeof entry.when === "string" ? when.check(entry.when) : "must be text"
            if (wrong) {
                problems.push({ source, message: `${where} (${entry.command}): when: ${wrong}` })
                return
            }
        }
        entries.push({
            key: entry.key, chord, command: entry.command, args: entry.args,
            when: entry.when, global: entry.global === true, source,
        })
    })
    return { entries, problems }
}

/**
 * Applies removals: an entry whose command starts with `-` removes the entries before it
 * for that command, on its key only when it names one.
 * @param {Keybinding[]} entries Every entry, oldest first
 * @returns {Keybinding[]}
 */
function effectiveKeybindings(entries) {
    let kept = []
    for (const entry of entries) {
        if (entry.command.startsWith("-")) {
            const command = entry.command.slice(1)
            kept = kept.filter((e) => e.command !== command || (entry.chord !== null && e.chord !== entry.chord))
        } else {
            kept.push(entry)
        }
    }
    return kept
}

/**
 * Builds a JSON Schema for settings.json, for completion in an editor.
 * @param {Record<string, SettingDeclaration>} declared
 * @returns {object}
 */
function settingsSchema(declared) {
    const properties = { $schema: { type: "string" } }
    const definitions = {}
    for (const [key, declaration] of Object.entries(declared).sort(([a], [b]) => a.localeCompare(b))) {
        properties[key] = {}
        for (const field of ["type", "default", "enum", "description", "items", "properties", "format", "minimum", "exclusiveMinimum", "maximum", "editPresentation"]) {
            if (field in declaration) properties[key][field] = declaration[field]
        }
        // What every entry of an object looks like is written once, for the entries there are and new ones.
        if (declaration.additionalProperties) {
            definitions[key] = declaration.additionalProperties
            const entry = { $ref: `#/definitions/${key}` }
            properties[key].properties = Object.fromEntries(Object.entries(declaration.properties ?? {}).map(([name, own]) => [name, { ...own, ...entry }]))
            properties[key].additionalProperties = entry
        }
    }
    return {
        $schema: "http://json-schema.org/draft-07/schema#",
        type: "object",
        allowComments: true,
        allowTrailingCommas: true,
        additionalProperties: false,
        properties,
        definitions,
    }
}

module.exports = {
    normalizeChord, normalizeKey, editsText, readSettings, resolveSettings, readKeybindings,
    effectiveKeybindings, settingsSchema, checkValue, commandMistakes, withCommandIds,
}
