/**
 * What a loaded Spoon exports in `bindings` is in the first list as commands, and **Spoons** lists only them. `spoons.skip` leaves a Spoon out. A Spoon can also bring lists, prefixes and settings of its own, as [a plugin](../write/spoon.md#if-you-write-a-spoon). For anything else a Spoon can do, use the setting `spoons.methods`:
 *
 * ```launcher
 * # The commands of the Spoons that are loaded
 * type spoons
 * press return
 * type tea
 * ```
 *
 * ```json
 * "spoons.methods": [
 *     { "title": "Countdown 25 min", "spoon": "hs_countdown-gt", "method": "countdownStart", "args": [25] },
 *     { "title": "Emoji Rain…", "spoon": "ScreenEffects", "method": "play", "args": ["emoji", { "text": "${query}" }] }
 * ]
 * ```
 *
 * The first starts a countdown of 25 minutes. The second asks for a text first and puts it where `${query}` is: type 🎈, and balloons fall.
 *
 * A property of a Spoon that is a text, a number or on and off is a setting too, on the page Other Spoons of the settings window:
 *
 * ```jsonc
 * "spoons.ScreenEffects.concert": "The Otters"
 * ```
 *
 * - It wins over the `config` that `init.js` gives the Spoon. Without it, the Spoon has its own value again.
 * - What the property is for is in the Spoon's documentation, since Hammerspoon does not tell.
 * - Some Spoons read a property only when they start. Give those their value in `init.js`.
 * - A property whose name looks like a password, a token or a key is left out. The values of the others are written into `settings.schema.json`, as every default is.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Says "command" where it said "action".
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `spoonAction`, `spoonMethod`, `spoonTextMethod`, `spoonList`.
 * - `spoons.run` with `{ spoon, action }`, `spoons.call` with `{ spoon, method, args, fallback }`; `spoons.callWithText` and `spoons.pickFrom` take a row of `spoons.methods`.
 */

// The other Spoons that are loaded: each action a Spoon exports in `bindings` is a row that
// runs it, any plugin or key can call a Spoon's method by name, and `spoons.methods` makes rows
// of the methods a person names.

"use strict"

/**
 * Writes a name in camel case, or with underscores, as words.
 * @param {string} name
 * @returns {string}
 */
const words = (name) => name.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/(^| )([a-z])/g, (found, space, letter) => space + letter.toUpperCase())

const HOLE = "${query}"
/** The same value with each text in it changed, also inside lists and objects. */
const eachText = (value, change) => {
    if (typeof value === "string") return change(value)
    if (Array.isArray(value)) return value.map((each) => eachText(each, change))
    if (typeof value !== "object" || value === null) return value
    return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, eachText(each, change)]))
}

const isText = (value) => typeof value === "string" && value !== ""

/**
 * The row of one element of what a list method returned: a text, a number, or an object in the
 * chooser's shape (`text`, `subText`, `value`) or with a `name` and a `doc`.
 * @param {any} element
 * @param {number} index
 * @returns {{ key: string, label: string, description?: string, value: any }}
 */
function choiceRow(element, index) {
    if (typeof element !== "object" || element === null) return { key: String(index), label: String(element), value: element }
    const text = [element.text, element.label, element.title, element.name].find(isText)
    const description = [element.subText, element.description, element.doc].find(isText)
    return { key: String(index), label: text ?? JSON.stringify(element), description, value: "value" in element ? element.value : element }
}

function plugin(cl) {
    const reported = new Set()

    // A setting of its own for each. The Spoon gets the value once the settings are read.
    const properties = cl.host.spoons?.properties() ?? []
    const settingOf = ({ spoon, name }) => `${spoon}.${name}`
    Promise.resolve().then(() => {
        for (const property of properties) {
            const value = cl.setting("enabled") === false ? undefined : cl.setting(`spoons.${settingOf(property)}`)
            cl.host.spoons.setProperty(property.spoon, property.name, value ?? property.value)
        }
    })

    // The person's entries that say which one to call. Another entry is a problem, shown once.
    function readMethods() {
        return cl.setting("methods").filter((entry) => {
            if (entry.method !== undefined ? entry.list === undefined && entry.pick === undefined : entry.list && entry.pick) return true
            const message = `spoons.methods, "${entry.title}": needs either a method, or a list with a pick`
            if (!reported.has(message)) cl.problem(message)
            reported.add(message)
            return false
        })
    }

    const takesText = (entry) => {
        let found = false
        eachText(entry.args ?? [], (text) => { found ||= text.includes(HOLE) })
        return found
    }

    // A row with fixed arguments calls at once. The others are the item of a command that asks first.
    function methodRows() {
        return readMethods().map((entry) => {
            const row = { id: entry.title, label: entry.title, description: "Spoon method", spoon: entry.spoon, method: entry.method, methodArgs: entry.args ?? [] }
            if (entry.list) return { ...row, kind: "spoonList", list: entry.list, pick: entry.pick, command: "spoons.pickFrom" }
            if (takesText(entry)) return { ...row, kind: "spoonTextMethod", number: entry.type === "number", command: "spoons.callWithText" }
            return { ...row, kind: "spoonMethod", command: "spoons.call", args: { spoon: entry.spoon, method: entry.method, args: entry.args, fallback: entry.fallback } }
        })
    }

    const notThere = (spoon, method) => cl.alert(cl.host.spoons.list().some((each) => each.name === spoon)
        ? `The Spoon ${spoon} has no ${method}()` : `The Spoon ${spoon} is not loaded`)

    // The rows of a list method. With no list there is nothing to ask, so the launcher closes.
    async function choices({ entry }) {
        const result = cl.host.spoons.call(entry.spoon, entry.list, [])
        if (!result.found) notThere(entry.spoon, entry.list)
        const value = result.found ? await settled(`${entry.spoon}.${entry.list}()`, result) : undefined
        if (Array.isArray(value)) return value.map(choiceRow)
        if (result.found && !result.error && value !== undefined) cl.alert(`${entry.spoon}.${entry.list}() gave no list`)
        cl.executeCommand("quickOpen.hide")
        return []
    }

    function callWithText({ entry, query }) {
        const fill = (each) => each === HOLE ? (entry.number ? Number(query) : query) : each.split(HOLE).join(query)
        return call({ spoon: entry.spoon, method: entry.method, args: eachText(entry.methodArgs, fill) })
    }
    const spoons = () => cl.host.spoons.list().filter((spoon) => !cl.setting("skip").includes(spoon.name))

    function rows() {
        const made = []
        for (const spoon of spoons()) {
            for (const action of spoon.actions) {
                made.push({
                    kind: "spoonAction", id: `${spoon.name}.${action.name}`, label: `${spoon.name}: ${action.message || words(action.name)}`,
                    description: "Spoon", keywords: [action.name, ...(action.keywords ?? [])], icon: action.icon, command: "spoons.run", args: { spoon: spoon.name, action: action.name },
                })
            }
        }
        return made
    }

    function failed(what, error) {
        cl.alert(`${what} failed`)
        cl.log("error", `${what}: ${error}`)
    }

    // What a Spoon's function returned, waited for: it may fail later, in a promise.
    async function settled(what, result) {
        if (result.error) return failed(what, result.error)
        try {
            return await result.value
        } catch (error) {
            return failed(what, String(error?.message ?? error))
        }
    }

    async function run({ spoon, action }) {
        const result = cl.host.spoons.run(spoon, action)
        if (!result.found) cl.alert(`There is no action ${action} in the Spoon ${spoon}`)
        else await settled(`${spoon}: ${action}`, result)
    }

    /**
     * @param {{ spoon: string, method: string, args?: any[], fallback?: string }} values `fallback`
     *   is what opens when the Spoon is not loaded: a URL, a file or an app's path
     */
    function call({ spoon, method, args, fallback }) {
        const result = cl.host.spoons.call(spoon, method, Array.isArray(args) ? args : [])
        if (result.found) return settled(`${spoon}.${method}()`, result)
        if (fallback) return cl.executeCommand("system.open", { target: fallback })
        notThere(spoon, method)
        return undefined
    }

    return {
        name: "spoons", displayName: "Other Spoons", version: "0.1.1",
        description: "Runs the commands of the other Hammerspoon Spoons you have loaded. In the settings you can add more of what a Spoon can do, and change how it is set up.",
        categories: ["The Launcher"],
        configuration: {
            skip: { type: "array", items: { type: "string" }, default: ["CommandLayer", "TextCapture"], description: "Spoons whose commands are not offered, such as one that has a plugin of its own." },
            methods: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "spoon"], properties: {
                title: { type: "string", description: "The name of the row." }, spoon: { type: "string", description: "The name of the Spoon." },
                method: { type: "string", description: "The method that the row calls." }, list: { type: "string", description: "Or a method that returns a list to choose from." },
                pick: { type: "string", description: "The method that gets the value picked from the list." }, args: { type: "array", description: "What the method gets; ${query} is the text you type, also inside an object." },
                type: { type: "string", enum: ["text", "number"], description: "What the typed text is passed as." }, fallback: { type: "string", description: "What opens when the Spoon is not loaded: an address, a file or an app." },
            } }, default: [], description: "Rows for methods of Spoons. A row calls a method, or shows what list returns and calls pick with the value you choose, then args." },
            ...Object.fromEntries(properties.map((property) => [settingOf(property), { type: typeof property.value, default: property.value, description: `The property ${property.name} of the Spoon ${property.spoon}.` }])),
        },
        commands: [
            { id: "spoons.run", run },
            { id: "spoons.call", run: call },
            {
                id: "spoons.callWithText",
                args: {
                    entry: { kind: "spoonTextMethod", pick: "spoons.methods", placeholder: "Which method" },
                    query: { text: true, placeholder: "Text for the method", validate: (text, values) => values.entry?.number && (text.trim() === "" || !Number.isFinite(Number(text))) ? "Type a number" : undefined },
                },
                run: callWithText,
            },
            {
                id: "spoons.pickFrom",
                args: {
                    entry: { kind: "spoonList", pick: "spoons.methods", placeholder: "Which list" },
                    choice: { options: choices, empty: "The list is empty" },
                },
                run: ({ entry, choice }) => call({ spoon: entry.spoon, method: entry.pick, args: [choice, ...entry.methodArgs] }),
            },
        ],
        sources: {
            "spoons.actions": { mode: "list", kinds: ["spoonAction"], pickers: ["root", "spoons"], rows },
            "spoons.methods": { mode: "list", kinds: ["spoonMethod", "spoonTextMethod", "spoonList"], pickers: ["root", "spoons"], rows: methodRows },
        },
        pickers: [{ name: "spoons", description: "What the other Spoons you have loaded can do.", title: "Spoons", placeholder: "Run a command of a Spoon", empty: "No other Spoon has commands" }],
    }
}

module.exports = Object.assign(plugin, { words, choiceRow })
