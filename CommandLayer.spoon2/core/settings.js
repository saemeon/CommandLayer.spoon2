// Reading settings.json and keybindings.json: VS Code's shapes, checked against what the
// plugins declare. A mistake is a problem with the file's name, never an exception.

"use strict"

const jsonc = require("../lib/jsonc.js")
const schema = require("./schema.js")
const when = require("./when.js")
const { MODIFIERS } = require("./taps.js")
const { NAMES, isKeyName } = require("../lib/chord.js")
const { distance } = require("../lib/spoken.js")

/** @typedef {{ source: string, message: string }} Problem */
/** @typedef {import('./schema.js').Declaration} SettingDeclaration */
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
        else if (main === null && isKeyName(part)) main = part
        else return null
    }
    if (main === null) return null
    return [...MODIFIERS.filter((m) => mods.has(m)), main].join("+")
}

/**
 * Writes a modifier that is a key by itself in one spelling: `rightcmd`, or `shift shift` for a double tap.
 * @param {string} key
 * @returns {string | null} The tap, or null when it is another key
 */
function normalizeTap(key) {
    if (typeof key !== "string") return null
    const steps = key.trim().toLowerCase().split(/\s+/).map((step) => {
        const [, side, name] = /^(left|right)?(.*)$/.exec(step) ?? []
        return `${side ?? ""}${ALIASES[name] ?? name}`
    })
    const isTap = steps.length <= 2 && steps.every((step) => step === steps[0] && MODIFIERS.includes(step.replace(/^(left|right)/, "")))
    return isTap ? steps.join(" ") : null
}

/**
 * Writes a key of keybindings.json in one spelling. It is a chord, a chord and the letters or digits
 * pressed after it, with a space between them: `ctrl+alt+k m p`, or a modifier by itself: `shift shift`.
 * @param {string} key
 * @returns {string | null} The key, or null when it does not read
 */
function normalizeKey(key) {
    if (typeof key !== "string") return null
    const tap = normalizeTap(key)
    if (tap) return tap
    const [first, ...then] = key.trim().replace(/\s*\+\s*/g, "+").split(/\s+/)
    const chord = normalizeChord(first)
    if (chord === null || !then.every((step) => /^[a-z0-9]$/i.test(step))) return null
    return [chord, ...then.map((step) => step.toLowerCase())].join(" ")
}

/**
 * What was probably meant, as the end of a message.
 * @param {string} word
 * @param {Iterable<string>} names
 */
function meant(word, names) {
    const [best] = word.length < 4 ? [] : [...names].map((name) => ({ name, far: distance(word, name) })).filter(({ far }) => far <= 2 && far < word.length / 2).sort((a, b) => a.far - b.far)
    return best ? `; did you mean "${best.name}"?` : ""
}

/**
 * Says what is wrong with a key that `normalizeKey` does not read.
 * @param {any} key
 * @returns {string}
 */
function keyMistake(key) {
    if (key === undefined) return 'there is no "key"'
    const said = `the key ${JSON.stringify(key)} does not read`
    if (typeof key !== "string") return `${said}: it must be text`
    const [first, ...then] = key.trim().toLowerCase().replace(/\s*\+\s*/g, "+").split(/\s+/)
    if (then.length && normalizeChord(first)) return `${said}: after the first key only single letters or digits can follow, such as "${first} s"`
    const unknown = first.split("+").find((part) => part !== "" && part !== "hyper" && !MODIFIERS.includes(ALIASES[part] ?? part) && !isKeyName(ALIASES[part] ?? part))
    if (!unknown) return `${said}: write one key, with ctrl, alt, shift or cmd before it, such as "shift+cmd+p"`
    // VS Code's names for places on the keyboard: `[Slash]`, `[KeyA]`, `numpad1`.
    const name = unknown.replace(/^\[(?:key|digit|arrow)?(.+)\]$/, "$1").replace(/^numpad/, "pad")
    return `there is no key "${unknown}"${name !== unknown && isKeyName(name) ? `; write "${name}"` : meant(unknown, NAMES)}`
}

/** Whether a key is several keys in a row. A double tap is one. */
const isSequence = (key) => key?.includes(" ") && !normalizeTap(key)

// Of these, the launcher can have those that the field has no use for at the moment: see `pressInField()` of the kernel.
const SHARED = ["space", "backspace", "left", "right"]
const sharesField = (chord) => SHARED.includes(chord)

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

// JavaScript quotes the text it stopped at, which could be a password written without quotes.
const unread = (error) => `does not parse: ${error.replace(/["'].*["']/s, "…")}`

/**
 * Reads the text of settings.json.
 * @param {string | null} text The file's text; null for no file
 * @param {string} [source] The name problems carry
 * @returns {{ values: Record<string, any>, problems: Problem[] }}
 */
function readSettings(text, source = "settings.json") {
    if (text === null || text === undefined) return { values: {}, problems: [] }
    const { value, error } = jsonc.parse(text)
    if (error) return { values: {}, problems: [{ source, message: unread(error) }] }
    if (value === undefined) return { values: {}, problems: [] }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return { values: {}, problems: [{ source, message: "must hold one object" }] }
    }
    return { values: value, problems: [] }
}

// The setting of this name in the default profile lists those that count in every one, as in VS Code.
const FOR_ALL = "workbench.settings.applyToAllProfiles"

/**
 * The settings of a profile, with those that come from the default one.
 * @param {Record<string, any>} values What the profile's file holds
 * @param {Record<string, any>} defaults What the default profile's file holds
 * @returns {Record<string, any>}
 */
function withShared(values, defaults) {
    const shared = Array.isArray(defaults[FOR_ALL]) ? defaults[FOR_ALL].filter((key) => typeof key === "string") : []
    const merged = { ...values }
    for (const key of [FOR_ALL, ...shared]) {
        if (Object.hasOwn(defaults, key)) merged[key] = defaults[key]
        else delete merged[key]
    }
    return merged
}

/**
 * Checks settings against what is declared and returns the values that count.
 * @param {Record<string, any>} values What settings.json holds
 * @param {Record<string, SettingDeclaration>} declared Every declared key, as `<plugin>.<key>`
 * @param {string} [source]
 * @param {Record<string, string>} [ended] Settings that there were, with what took their place
 * @returns {{ values: Record<string, any>, problems: Problem[] }} Defaults, with valid values over them
 */
function resolveSettings(values, declared, source = "settings.json", ended = {}) {
    const problems = []
    const resolved = {}
    for (const [key, declaration] of Object.entries(declared)) {
        if ("default" in declaration) resolved[key] = declaration.default
    }
    for (const [key, value] of Object.entries(values)) {
        // Names the schema for an editor.
        if (key === "$schema") continue
        const declaration = Object.hasOwn(declared, key) ? declared[key] : undefined
        if (!declaration) {
            problems.push({ source, message: Object.hasOwn(ended, key) ? `"${key}" has ended: ${ended[key]}` : `"${key}" is not a setting` })
            continue
        }
        const fits = schema.clean(value, declaration, key)
        for (const message of fits.mistakes) problems.push({ source, message })
        if ("value" in fits) resolved[key] = fits.value
    }
    return { values: resolved, problems }
}

const KEY_FIELDS = Object.keys(schema.KEYBINDING.properties)

/**
 * What is wrong with the fields of an entry, but for its key and its condition.
 * @param {Record<string, any>} entry
 * @returns {string[]}
 */
function fieldMistakes(entry) {
    const wrong = Object.keys(entry).filter((field) => !KEY_FIELDS.includes(field)).map((field) => field === "systemWide" ? '"systemWide" is called "global" here'
        : `there is no field "${field}"; an entry can have key, command, args, when and global`)
    if (entry.args !== undefined && (typeof entry.args !== "object" || entry.args === null || Array.isArray(entry.args))) wrong.push('"args" must be an object, such as { "picker": "files" }')
    if (entry.global !== undefined && typeof entry.global !== "boolean") wrong.push('"global" must be true or false')
    return wrong
}

/**
 * Reads keybindings: a list of `{ key, command, args, when, global }`.
 * An entry with a mistake is left out as a whole: without its condition, a key would work everywhere.
 * @param {string | any[] | null} input The text of keybindings.json, or a list already read
 * @param {string} source The name problems and entries carry
 * @returns {{ entries: Keybinding[], problems: Problem[] }}
 */
function readKeybindings(input, source) {
    if (input === null || input === undefined) return { entries: [], problems: [] }
    let list = input
    if (typeof input === "string") {
        const { value, error } = jsonc.parse(input)
        if (error) return { entries: [], problems: [{ source, message: unread(error) }] }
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
        if (typeof entry.command !== "string") {
            problems.push({ source, message: `${where} has no command` })
            return
        }
        if (["", "-"].includes(entry.command.trim())) {
            problems.push({ source, message: `${where}: the command ${JSON.stringify(entry.command)} names nothing; to take a key away, write "-" and the id of its command, such as "-quickOpen"` })
            return
        }
        const mistakes = fieldMistakes(entry)
        if (mistakes.length) {
            problems.push(...mistakes.map((message) => ({ source, message: `${where} (${entry.command}) is left out: ${message}` })))
            return
        }
        const removal = entry.command.startsWith("-")
        const chord = entry.key === undefined && removal ? null : normalizeKey(entry.key)
        if (chord === null && !(removal && entry.key === undefined)) {
            problems.push({ source, message: `${where} (${entry.command}): ${keyMistake(entry.key)}` })
            return
        }
        const [first] = chord?.split(" ") ?? []
        // Without the kind it would take return away from every row, and as a global key from every app.
        if (!removal && first === "enter" && (entry.global === true || !(typeof entry.when === "string" && (when.check(entry.when) || when.viewItems(entry.when))))) {
            problems.push({ source, message: `${where} (${entry.command}): ${entry.global === true ? "enter alone cannot be global" : `enter alone runs the highlighted row; for one kind of row name the kind, such as "when": "viewItem == 'file'", or add a modifier, such as cmd+enter`}` })
            return
        }
        if (!removal && isSequence(chord) && entry.global !== true) {
            problems.push({ source, message: `${where} (${entry.command}): several keys in a row need "global": true` })
            return
        }
        if (!removal && editsText(first) && (entry.global === true || !sharesField(chord))) {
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
 * for that command, on its key only when it names one, and with its condition only when it has one.
 * @param {Keybinding[]} entries Every entry, oldest first
 * @returns {{ kept: Keybinding[], removed: (Keybinding & { by: string })[], idle: Keybinding[] }} `by` is where the
 *   removal was written; `idle` are the removals that fit no key
 */
function effectiveKeybindings(entries) {
    let kept = []
    const removed = []
    const idle = []
    const plain = (clause) => clause.replace(/\s+/g, "")
    for (const entry of entries) {
        if (entry.command.startsWith("-")) {
            const command = entry.command.slice(1)
            const stays = (e) => e.command !== command || (entry.chord !== null && e.chord !== entry.chord)
                || (entry.when !== undefined && (!e.when || plain(e.when) !== plain(entry.when)))
            const gone = kept.filter((e) => !stays(e))
            if (!gone.length) idle.push(entry)
            removed.push(...gone.map((e) => ({ ...e, by: entry.source })))
            kept = kept.filter(stays)
        } else {
            kept.push(entry)
        }
    }
    return { kept, removed, idle }
}

// `plex.watch.requires` is a setting that every command has.
const REQUIRES_SUFFIX = ".requires"
const REQUIRES = { type: "array", items: { type: "string", format: "when" }, description: "Experimental. What has to be true before this command runs: conditions such as tailscaleOn or wiimSource == 'HDMI'. The launcher makes them true when it can; otherwise the command does not run." }

/**
 * Builds a JSON Schema for settings.json, for completion in an editor.
 * @param {Record<string, SettingDeclaration>} declared
 * @param {string[]} [ids] Every command
 * @returns {object}
 */
function settingsSchema(declared, ids = []) {
    const properties = { $schema: { type: "string" } }
    const definitions = { command: schema.commandIds(ids) }
    for (const [key, declaration] of Object.entries(declared).sort(([a], [b]) => a.localeCompare(b))) {
        if (declaration.secret) {
            const { description = "" } = declaration
            // Any value is marked as a mistake.
            properties[key] = { description: `${description} It is kept in the macOS Keychain; enter it with the command "Set ${schema.words(key.split(".").pop() ?? "")}…".`.trim(), not: {}, errorMessage: "A secret does not belong in this file", doNotSuggest: true }
            continue
        }
        properties[key] = { ...schema.withCommandIds(declaration) }
        // What every entry of an object looks like is written once, for the entries there are and new ones.
        if (typeof declaration.additionalProperties === "object") {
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
        patternProperties: { "^.+\\.requires$": REQUIRES },
        definitions,
    }
}

/**
 * Builds the schemas of the files that a plugin declares with `schema`, the name of the schema's own file.
 * @param {any[]} files
 * @returns {{ file: string, name: string, schema: object }[]}
 */
function fileSchemas(files) {
    return files.filter(({ schema: name }) => name).map(({ schema: name, file, path, title, order, ...declaration }) => ({
        file, name,
        schema: {
            $schema: "http://json-schema.org/draft-07/schema#", allowComments: true, allowTrailingCommas: true,
            ...path.reduceRight((inner, key) => ({ type: "object", properties: { [key]: inner } }), declaration),
        },
    }))
}

module.exports = { FOR_ALL, withShared,
    normalizeChord, normalizeKey, normalizeTap, meant, isSequence, editsText, sharesField, readSettings, resolveSettings, readKeybindings,
    effectiveKeybindings, settingsSchema, fileSchemas, REQUIRES, REQUIRES_SUFFIX,
}
