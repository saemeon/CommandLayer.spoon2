// Reads what a plugin declares: one mistake costs one part, and is reported.

"use strict"

const when = require("./when.js")
const pickerFields = require("./pickers.js")
const panel = require("../lib/panel.js")

const CONTEXT_TYPES = { title: "string", hint: "string", command: "string", args: "object", instant: "boolean" }

// The fields each part of a declaration may have. Another one is a mistake that is shown.
const FIELDS = {
    plugin: ["name", "displayName", "description", "categories", "permissions", "privacy", "author", "version", "links", "requires", "configuration", "configurationDefaults", "endedSettings", "files", "commands", "sources", "pickers", "panel", "keybindings", "context", "presenters", "rankers", "presets", "previews", "iconThemes", "theme", "picked", "running", "needed", "typedKind", "kinds", "dispose"],
    command: ["id", "title", "description", "category", "icon", "palette", "when", "args", "confirm", "after", "prefix", "toggled", "requires", "keywords", "first", "run", "cancellable", "released"],
    argument: ["kind", "when", "pick", "options", "text", "validate", "current", "preferCurrent", "optional", "canPickMany", "title", "placeholder", "empty"],
    panel: ["title", "description", "prefix", "placeholder", "root", "icon", "value", "refresh", "every", "presenter", "items"],
    source: ["mode", "rows", "kinds", "pickers", "inFirstList", "uses", "delay"],
    picker: ["name", "keywords", "palette", "replaces", ...Object.keys(pickerFields.PROPERTIES).filter((field) => field !== "enabled")],
    contextKey: ["get", "when", "item", "title", "command", "args", "hint", "instant"],
    preset: ["title", "settings"],
    entry: ["command", "picker", "args", "title", "icon", "mnemonic", "after", "repeat", "when"],
}

// The parts of a declaration that hold more than one thing, and how.
const LISTS = ["commands", "pickers", "presets"]
const OBJECTS = ["links", "permissions", "configuration", "configurationDefaults", "endedSettings", "files", "sources", "presenters", "rankers", "previews", "iconThemes", "context", "panel", "kinds"]
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * A plugin's declaration without the parts that could not be read, so that one mistake costs one part.
 * @param {any} declaration
 * @param {(message: string) => void} report
 */
function readable(declaration, report) {
    const read = { ...declaration }
    // An entry of these is an object with fields of its own.
    const isEntry = (part, value) => isObject(value) || !["configuration", "files", "sources", "presenters", "rankers", ...LISTS].includes(part)
    for (const part of [...LISTS, ...OBJECTS]) {
        const value = declaration[part]
        if (value === undefined) continue
        const isList = LISTS.includes(part)
        if (isList ? !Array.isArray(value) : !isObject(value)) {
            report(`"${part}" must be ${isList ? "a list" : "an object"}`)
            delete read[part]
            continue
        }
        const wrong = Object.entries(value).filter(([, entry]) => !isEntry(part, entry)).map(([name]) => name)
        for (const name of wrong) report(`${part}, ${isList ? `entry ${Number(name) + 1}` : name}: must be an object`)
        read[part] = isList ? value.filter((entry) => isEntry(part, entry)) : Object.fromEntries(Object.entries(value).filter(([name]) => !wrong.includes(name)))
    }
    // What is told of the plugin. A mistake here costs only that text.
    const isText = (value) => typeof value === "string"
    for (const [field, fits, form] of /** @type {[string, (value: any) => boolean, string][]} */ ([
        ["categories", (value) => Array.isArray(value) && value.every(isText), "a list of texts"],
        ["permissions", (value) => Object.values(value).every(isText), "an object of texts"],
        ...["privacy", "author", "version"].map((name) => [name, isText, "a text"]),
    ])) {
        if (read[field] === undefined || fits(read[field])) continue
        report(`"${field}" must be ${form}`)
        delete read[field]
    }
    // The names a person reads and types.
    for (const part of LISTS) {
        read[part] = read[part]?.map((entry) => {
            const wrong = ["title", "description", "category", "prefix"].filter((field) => entry[field] !== undefined && typeof entry[field] !== "string")
            for (const field of wrong) report(`${entry.id ?? entry.name}: "${field}" must be a text`)
            return wrong.length ? Object.fromEntries(Object.entries(entry).filter(([field]) => !wrong.includes(field))) : entry
        })
    }
    return read
}

/** A declaration with the lists and commands of its field `panel` among its own. A mistake in it leaves the rest. */
function withPanel(declaration, cl, report) {
    const { panel: spec } = declaration
    if (!spec) return declaration
    for (const field of Object.keys(spec)) if (!FIELDS.panel.includes(field)) report(`panel: there is no field "${field}"`)
    try {
        const parts = panel(cl, { title: declaration.displayName ?? declaration.name, ...spec, name: declaration.name })
        return {
            ...declaration, commands: [...parts.commands, ...(declaration.commands ?? [])],
            sources: { ...parts.sources, ...declaration.sources }, pickers: [...parts.pickers, ...(declaration.pickers ?? [])],
        }
    } catch (error) {
        report(error.message)
        return declaration
    }
}

/** Whether a name is the plugin's own or starts with it. */
const owns = (name, id) => id === name || id.startsWith(`${name}.`)

/**
 * The parts of a declaration that can be used. What is twice, in this plugin or another one, is for the kernel to see.
 * @param {any} declaration As `readable` and `withPanel` leave it
 * @param {(message: string) => void} report
 */
function checked(declaration, report) {
    const { name } = declaration
    const known = (part, value, place) => {
        for (const key of Object.keys(value ?? {})) if (!FIELDS[part].includes(key)) report(`${place}there is no field "${key}"`)
    }
    const entries = (part) => Object.entries(declaration[part] ?? {})
    known("plugin", declaration, "")

    const commands = (declaration.commands ?? []).filter((command) => {
        const { id } = command
        if (typeof id !== "string" || !owns(name, id)) { report(`the command "${id}" is outside the plugin's name`); return false }
        const wrong = command.when ? when.check(command.when) : null
        if (wrong) { report(`${id}: when: ${wrong}`); return false }
        const unclear = command.toggled ? when.check(command.toggled) : null
        if (unclear) report(`${id}: toggled: ${unclear}`)
        // Without its conditions it could run when it must not.
        if (command.requires !== undefined && !(Array.isArray(command.requires) && command.requires.every((clause) => typeof clause === "string"))) { report(`${id}: requires: must be a list of conditions, such as ["online"]`); return false }
        if (typeof command.run !== "function") { report(`the command "${id}" has no function "run"`); return false }
        // A question that cannot be read would stop the lists that look at each command.
        const noObject = Object.entries(command.args ?? {}).find(([, spec]) => !isObject(spec))
        if (noObject) { report(`${id}, argument ${noObject[0]}: must be an object`); return false }
        known("command", command, `${id}: `)
        for (const [argument, spec] of Object.entries(command.args ?? {})) known("argument", spec, `${id}, argument ${argument}: `)
        return true
    })
    const sources = entries("sources").filter(([id, source]) => {
        if (!owns(name, id)) { report(`the source "${id}" is outside the plugin's name`); return false }
        if (!["list", "search", "actions"].includes(source.mode)) { report(`the source "${id}" needs mode "list", "search" or "actions"`); return false }
        if (typeof source.rows !== "function") { report(`the source "${id}" has no function "rows"`); return false }
        known("source", source, `the source "${id}": `)
        return true
    })
    const rankers = entries("rankers").filter(([id, ranker]) => {
        if (typeof ranker.rank !== "function") report(`rankers, ${id}: has no function "rank"`)
        return typeof ranker.rank === "function"
    })
    for (const preset of declaration.presets ?? []) {
        known("preset", preset, `the preset "${preset.title}": `)
        if (!isObject(preset.settings)) report(`the preset "${preset.title}" has no settings`)
    }
    const previews = entries("previews").filter(([kind, preview]) => {
        if (typeof preview !== "function") report(`previews, ${kind}: must be a function`)
        return typeof preview === "function"
    })
    const kinds = entries("kinds").filter(([kind, other]) => {
        if (typeof other !== "string") report(`kinds, ${kind}: must be the name of another kind`)
        return typeof other === "string"
    })
    const hasTheme = typeof declaration.theme === "function"
    if (declaration.theme !== undefined && !hasTheme) report("theme: must be a function")
    const pickers = (declaration.pickers ?? []).filter((picker) => {
        if (typeof picker.name !== "string" || picker.name === "") { report("a picker has no name"); return false }
        known("picker", picker, `the picker "${picker.name}": `)
        return true
    })
    const context = entries("context").map(([key, value]) => [key, typeof value === "function" ? { get: value } : value]).filter(([key, entry]) => {
        known("contextKey", entry, `the context key "${key}": `)
        const wrongType = Object.entries(CONTEXT_TYPES).find(([field, type]) => entry?.[field] !== undefined && typeof entry[field] !== type)
        if (typeof entry?.get === "function" && !wrongType) return true
        report(`the context key "${key}": ${wrongType ? `${wrongType[0]} must be a ${wrongType[1]}` : "it has no function get"}`)
        return false
    })
    return { commands, sources, presenters: entries("presenters"), rankers, previews, kinds, theme: hasTheme ? declaration.theme : undefined, pickers, context }
}

module.exports = { ENTRY_FIELDS: FIELDS.entry, isObject, owns, readable, withPanel, checked }
