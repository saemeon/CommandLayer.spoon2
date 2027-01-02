// What a declaration says about a value, in the words of JSON Schema and VS Code's additions. The
// files of the person and the changes of the settings window are checked here and nowhere else.

"use strict"

const when = require("./when.js")

/**
 * @typedef {object} Declaration
 * @property {string | string[]} [type]
 * @property {any} [default]
 * @property {string} [description]
 * @property {any[]} [enum]
 * @property {string[]} [enumItemLabels] A name for each choice
 * @property {string[]} [enumDescriptions] What each choice does
 * @property {(choice: any, appearance: "light" | "dark") => string | null} [enumPicture] How a choice looks, as the address of an image, for the settings window. Null when there is none
 * @property {string} [format]
 * @property {string} [pattern]
 * @property {string} [patternErrorMessage]
 * @property {number} [minLength]
 * @property {number} [maxLength]
 * @property {number} [minimum]
 * @property {number} [exclusiveMinimum]
 * @property {number} [maximum]
 * @property {number} [exclusiveMaximum]
 * @property {number} [multipleOf]
 * @property {any} [items]
 * @property {number} [minItems]
 * @property {number} [maxItems]
 * @property {boolean} [uniqueItems]
 * @property {Record<string, any>} [properties]
 * @property {string[]} [required]
 * @property {any} [additionalProperties]
 * @property {string} [editPresentation]
 * @property {string} [category] The page of the settings window: where a setting of the launcher is, and where one of a plugin is shown too
 * @property {number} [order]
 * @property {string} [deprecationMessage]
 * @property {boolean} [secret] Kept in the Keychain and never in a file; only for a setting that is a text
 */

const DATE = "\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])"
const TIME = "([01]\\d|2[0-3]):[0-5]\\d:([0-5]\\d|60)(\\.\\d+)?(z|[+-]([01]\\d|2[0-3]):[0-5]\\d)"
const NAME = "[a-z\\d]([a-z\\d-]{0,61}[a-z\\d])?"
const BYTE = "(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)"
const matches = (pattern) => (text) => new RegExp(`^(${pattern})$`, "i").test(text)

function isRegex(text) {
    try { return Boolean(new RegExp(text, "u")) } catch { return false }
}

function isIpv6(text) {
    const halves = text.split("::")
    const groups = halves.flatMap((half) => half ? half.split(":") : [])
    return halves.length <= 2 && groups.every(matches("[\\da-f]{1,4}")) && (halves.length === 2 ? groups.length < 8 : groups.length === 8)
}

// Each format VS Code checks in a settings file: the test, and an example for the message.
// `command` and `when` are this launcher's own; a command is checked against the commands there are.
/** @type {Record<string, [(text: string) => boolean, string]>} */
const FORMATS = {
    "color-hex": [matches("#([\\da-f]{3,4}|([\\da-f]{2}){3,4})"), "a colour such as #FF9500 or #FF950080"],
    date: [matches(DATE), "a date such as 2026-12-31"],
    time: [matches(TIME), "a time such as 18:30:00Z"],
    "date-time": [matches(`${DATE}T${TIME}`), "a date and time such as 2026-12-31T18:30:00Z"],
    duration: [matches("P(?!$)(\\d+Y)?(\\d+M)?(\\d+W)?(\\d+D)?(T(?=\\d)(\\d+H)?(\\d+M)?(\\d+(\\.\\d+)?S)?)?"), "a duration such as PT15M"],
    uuid: [matches("[\\da-f]{8}(-[\\da-f]{4}){3}-[\\da-f]{12}"), "a UUID"],
    email: [matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"), "an email address"],
    hostname: [matches(`(?=.{1,253}$)${NAME}(\\.${NAME})*`), "a host name"],
    ipv4: [matches(`${BYTE}(\\.${BYTE}){3}`), "an address such as 192.0.2.1"],
    ipv6: [isIpv6, "an address such as 2001:db8::1"],
    uri: [matches("[a-z][a-z\\d+.-]*:\\S+"), "an address such as https://example.com"],
    "uri-reference": [matches("\\S*"), "an address without spaces"],
    regex: [isRegex, "a regular expression"],
    when: [(text) => !when.check(text), "a condition such as online && hostName == 'work'"],
}

const isCommand = (declaration) => declaration?.format === "command"
// Between two groups of a list of commands.
const LINE = "-"
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const isMissing = (value) => value === undefined || (typeof value === "string" && value.trim() === "")
// More choices than this are not listed in a message.
const LISTED = 12

/** A setting's name as a person reads it: `cloneRoots` is "Clone Roots". */
const words = (name) => name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase())

/**
 * Says what is wrong with a declaration's `secret`.
 * @param {Declaration} declaration
 * @returns {string | null}
 */
function secretMistake(declaration) {
    if (declaration.secret) return declaration.type !== "string" ? 'a secret needs the type "string"' : "default" in declaration ? "a secret has no default" : null
    const inner = [declaration.items, declaration.additionalProperties, ...Object.values(declaration.properties ?? {})].filter(isObject)
    return inner.some((each) => each.secret || secretMistake(each)) ? "a secret has to be a setting of its own, not a part of one" : null
}

/**
 * Checks one value, without what is inside a list or an object.
 * @param {any} value
 * @param {Declaration} declaration
 * @returns {string | null} What is wrong, or null
 */
function checkValue(value, declaration) {
    const actual = Array.isArray(value) ? "array" : value === null ? "null" : typeof value
    const types = [declaration.type ?? []].flat()
    if (types.length && !types.includes(actual) && !(types.includes("integer") && Number.isInteger(value))) {
        return types.includes("integer") && actual === "number" ? "must be a whole number" : `must be ${types.join(" or ")}, not ${actual}`
    }
    if (declaration.enum && !declaration.enum.includes(value)) {
        const choices = declaration.enum.map((choice) => JSON.stringify(choice))
        return choices.length > LISTED ? `there is no ${JSON.stringify(value)}` : `must be one of ${choices.join(", ")}`
    }
    if (actual === "string") {
        const [fits, example] = FORMATS[/** @type {string} */ (declaration.format)] ?? []
        // An empty text is a setting that says nothing, as long as it is no colour.
        if (fits && !fits(value) && (value !== "" || declaration.format === "color-hex")) return `must be ${example}`
        if (value.length < (declaration.minLength ?? 0)) return `must have at least ${declaration.minLength} characters`
        if (value.length > (declaration.maxLength ?? Infinity)) return `must have at most ${declaration.maxLength} characters`
        if (declaration.pattern && !isRegex(declaration.pattern)) return `cannot be checked: the pattern ${declaration.pattern} does not read`
        if (declaration.pattern && !new RegExp(declaration.pattern, "u").test(value)) return declaration.patternErrorMessage ?? `must match ${declaration.pattern}`
    }
    if (actual === "number") {
        if (value < (declaration.minimum ?? -Infinity) || value <= (declaration.exclusiveMinimum ?? -Infinity)) return "is too small"
        if (value > (declaration.maximum ?? Infinity) || value >= (declaration.exclusiveMaximum ?? Infinity)) return "is too large"
        if (declaration.multipleOf && Math.abs(value / declaration.multipleOf - Math.round(value / declaration.multipleOf)) > 1e-9) return `must be a multiple of ${declaration.multipleOf}`
    }
    if (actual === "array") {
        const { minItems = 0, maxItems = Infinity } = declaration
        if (value.length < minItems || value.length > maxItems) {
            const few = value.length < minItems
            return `needs ${minItems === maxItems ? "" : few ? "at least " : "at most "}${few ? minItems : maxItems} ${(few ? minItems : maxItems) === 1 ? "value" : "values"}`
        }
        if (declaration.uniqueItems && new Set(value.map((each) => JSON.stringify(each))).size < value.length) return "has the same value twice"
    }
    return null
}

/**
 * Checks a value and what is inside it, and leaves out what is wrong: one property of an object, but
 * a whole entry of a list, since half an entry could do something else than the person meant.
 * @param {any} value
 * @param {Declaration} declaration
 * @param {string} name What the messages call it
 * @returns {{ value?: any, mistakes: string[], whole?: boolean }} Without a value when nothing of it
 *   can be used; `whole` when nothing that is declared was left out
 */
function clean(value, declaration, name) {
    // Without the value: what is said here reaches the screen and the console.
    if (declaration.secret) return { mistakes: [`${name}: is a secret and does not belong in settings.json. Take it out there, and enter it with the command "Set ${words(name.split(".").pop() ?? "")}…"`] }
    const wrong = checkValue(value, declaration)
    if (wrong) return { mistakes: [`${name}: ${wrong}`] }
    const mistakes = declaration.deprecationMessage ? [`${name}: ${declaration.deprecationMessage}`] : []
    let whole = true
    const part = (each, declared, where, inList = false) => {
        const result = clean(each, declared, where)
        mistakes.push(...result.mistakes)
        if (!result.whole) whole = false
        return "value" in result && (result.whole || !inList) ? [result.value] : []
    }
    let kept = value
    if (Array.isArray(value) && declaration.items) {
        kept = value.flatMap((each, index) => part(each, declaration.items, `${name}, entry ${index + 1}`, true))
        // An entry fewer than needed was named above.
        if (kept.length < (declaration.minItems ?? 0)) return { mistakes }
    }
    if (isObject(value)) {
        const { properties = {}, additionalProperties: others } = declaration
        const required = isCommand(declaration) ? ["command"] : declaration.required ?? []
        kept = Object.fromEntries(Object.entries(value).flatMap(([key, each]) => {
            const declared = Object.hasOwn(properties, key) ? properties[key] : others
            if (declared === false) {
                mistakes.push(`${name}: there is no "${key}"; there are ${Object.keys(properties).join(", ")}`)
                return []
            }
            return isObject(declared) ? part(each, declared, `${name}${/, entry \d+$/.test(name) ? ", " : "."}${key}`).map((one) => [key, one]) : [[key, each]]
        }))
        const missing = required.filter((key) => isMissing(value[key]))
        if (missing.length) mistakes.push(`${name}: needs ${missing.map((key) => `a ${key}`).join(" and ")}`)
        if (required.some((key) => isMissing(kept[key]))) return { mistakes }
    }
    return { value: kept, mistakes, whole }
}

/**
 * Finds the commands a setting names that do not exist. A setting holds commands when it, or its
 * `items`, says `format: "command"`: a command's id, or `{ command, args, title }`.
 * @param {string} key
 * @param {any} value As the person wrote it
 * @param {Declaration} declaration
 * @param {(id: string) => boolean} exists
 * @returns {string[]}
 */
function commandMistakes(key, value, declaration, exists) {
    // What is no text at all, `clean` has named.
    const mistake = (entry, where) => {
        const id = entry?.command ?? entry
        return typeof id !== "string" || exists(id) ? [] : [`${where}: there is no command "${id}"`]
    }
    if (isCommand(declaration)) return mistake(value, key)
    if (!isCommand(declaration.items) || !Array.isArray(value)) return []
    return value.flatMap((entry, index) => entry === LINE && declaration.items.lines ? [] : mistake(entry, `${key}, entry ${index + 1}`))
}

// Where a schema for an editor has the ids of all commands, once.
const COMMAND = { $ref: "#/definitions/command" }

/** @param {string[]} ids */
const commandIds = (ids) => ({ type: "string", enum: ids })

/**
 * A declaration for an editor, which leads to the ids of the commands where it takes one. The ids are in
 * `definitions.command` of the schema: see `commandIds`.
 * @param {Declaration} declaration
 * @returns {any}
 */
function withCommandIds(declaration) {
    if (isCommand(declaration)) return { ...declaration, ...COMMAND }
    if (!isCommand(declaration.items)) return declaration
    const { properties, lines, additionalProperties = false } = declaration.items
    const object = { type: "object", required: ["command"], additionalProperties, properties: { ...properties, command: COMMAND } }
    const forms = [COMMAND, ...(lines ? [{ type: "string", enum: [LINE] }] : []), ...(properties ? [object] : [])]
    return { ...declaration, items: forms.length > 1 ? { anyOf: forms } : COMMAND }
}

// One entry of keybindings.json. `readKeybindings` takes its fields from here.
const KEYBINDING = {
    type: "object", required: ["command"], additionalProperties: false,
    properties: {
        key: { type: "string", description: "The key, such as ctrl+alt+w, or several in a row, such as ctrl+alt+k m. The return key is enter." },
        command: { type: "string", description: "The command that the key runs. With - before it, the command loses this key, or all its keys if there is no key." },
        args: { type: "object", description: "The arguments of the command, such as { \"picker\": \"files\" }." },
        when: { type: "string", description: "The key works only while this is true, such as viewItem == 'file'." },
        global: { type: "boolean", default: false, description: "Whether the key works in every app, and not only while the launcher is open." },
    },
}

/**
 * Builds a JSON Schema for keybindings.json, for completion in an editor.
 * @param {{ ids: string[], withKeys: string[], contextKeys: string[] }} known The commands, those of them that
 *   have a key which can be taken away, and the names that a condition can ask for
 */
function keybindingsSchema({ ids, withKeys, contextKeys }) {
    const { command, when: clause } = KEYBINDING.properties
    const properties = {
        ...KEYBINDING.properties,
        // The pattern takes each removal, as the keys of a plugin that is off are not known here.
        command: { description: command.description, anyOf: [COMMAND, { type: "string", enum: withKeys.map((id) => `-${id}`) }, { type: "string", pattern: "^-." }] },
        when: { ...clause, description: `${clause.description} It can ask for ${contextKeys.join(", ")}, and for a setting, such as config.quickOpen.compact.` },
    }
    return {
        $schema: "http://json-schema.org/draft-07/schema#", allowComments: true, allowTrailingCommas: true,
        type: "array", items: { ...KEYBINDING, properties }, definitions: { command: commandIds(ids) },
    }
}

module.exports = { FORMATS, KEYBINDING, words, secretMistake, checkValue, clean, commandMistakes, commandIds, withCommandIds, keybindingsSchema }
