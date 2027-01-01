// The Spoons that are loaded, and the actions they export, as plain data.

"use strict"

/** @returns {Record<string, any>} */
const loaded = () => /** @type {any} */ (hs.spoons)

// Runs a function of a Spoon and says what happened, so a plugin never sees `hs`.
function attempt(fn, self, args) {
    if (typeof fn !== "function") return { found: false }
    try {
        return { found: true, value: fn.apply(self, args) }
    } catch (error) {
        return { found: true, error: String(error?.message ?? error) }
    }
}

/**
 * The function a binding runs, in the forms `hs.spoons` takes: a plain function, or an object
 * with `pressed` or `released`.
 * @param {any} binding
 * @returns {Function | undefined}
 */
function handlerOf(binding) {
    if (typeof binding === "function") return binding
    return [binding?.pressed, binding?.released].find((each) => typeof each === "function")
}

/**
 * The actions among a Spoon's `bindings`. Hammerspoon itself does not read `icon` and `keywords`.
 * @param {any} bindings
 * @returns {{ name: string, message: string, icon?: Record<string, any>, keywords?: string[] }[]}
 */
function actionsOf(bindings) {
    if (!bindings || typeof bindings !== "object") return []
    return Object.keys(bindings).filter((action) => handlerOf(bindings[action]))
        .map((action) => {
            const { message, icon, keywords } = bindings[action]
            return {
                name: action, message: typeof message === "string" ? message : "",
                ...(icon && typeof icon === "object" ? { icon } : {}),
                ...(Array.isArray(keywords) ? { keywords: keywords.filter((word) => typeof word === "string") } : {}),
            }
        })
}

/**
 * The plugins a Spoon brings for the launcher in its field `commandLayer`: a declaration, a function
 * that gets `cl` and returns it, or a list of these. Each is loaded on its own.
 * @param {string} name The Spoon's name, for the message of a mistake
 * @param {any} spoon
 * @returns {((cl: any) => any)[]}
 */
function pluginsOf(name, spoon) {
    const isList = Array.isArray(spoon.commandLayer)
    return (isList ? spoon.commandLayer : [spoon.commandLayer]).map((given, index) => (cl) => {
        let made
        try {
            made = typeof given === "function" ? given.call(spoon, cl) : given
        } catch (error) {
            throw new Error(`the Spoon ${name}: ${error?.message ?? error}`, { cause: error })
        }
        if (typeof made?.name !== "string" || !made.name) throw new Error(`the Spoon ${name}: commandLayer${isList ? `[${index}]` : ""} must give a plugin with a name`)
        return made
    })
}

const ABOUT = ["name", "author", "version", "description"]
const isSimple = (value) => ["string", "number", "boolean"].includes(typeof value)
// The value of a property is written into the settings' schema, where no password may be.
const isSecret = (name) => /token|password|passphrase|secret|credential|key$/i.test(name)

/** The names of the properties that a setting can hold: a text, a number, or on and off. */
const simpleProperties = (spoon) => Object.entries(Object.getOwnPropertyDescriptors(spoon ?? {}))
    .filter(([name, { writable, value }]) => writable && isSimple(value) && /^[a-z]\w*$/i.test(name) && !ABOUT.includes(name) && !isSecret(name))
    .map(([name]) => name)

// What each Spoon had before a setting changed it.
/** @type {WeakMap<object, Record<string, any>>} */
const before = new WeakMap()
function ownValue(spoon, name) {
    if (!before.has(spoon)) before.set(spoon, {})
    const values = /** @type {Record<string, any>} */ (before.get(spoon))
    if (!Object.hasOwn(values, name)) values[name] = spoon[name]
    return values[name]
}

// The texts a Spoon holds by name in one property, each a text or a function that gives one.
const textsOf = (spoon, property) => Object.entries(loaded()[spoon]?.[property] ?? {}).filter(([, text]) => ["string", "function"].includes(typeof text))

// `value` is what the function returned, which may be a promise that fails later.
const service = () => ({
    spoons: {
        // `Object.keys(hs.spoons)` is exactly the loaded Spoons; a Spoon's actions are its `bindings`.
        list: () => Object.keys(loaded()).sort().map((name) => ({ name, actions: actionsOf(loaded()[name]?.bindings) })),
        /** The simple properties of the other Spoons, each with the value that the Spoon or `init.js` gave it. */
        properties: () => Object.keys(loaded()).sort().filter((spoon) => spoon !== "CommandLayer")
            .flatMap((spoon) => simpleProperties(loaded()[spoon]).map((name) => ({ spoon, name, value: ownValue(loaded()[spoon], name) }))),
        setProperty: (spoon, name, value) => { if (loaded()[spoon]) loaded()[spoon][name] = value },
        withPlugin: () => Object.keys(loaded()).sort().filter((name) => loaded()[name]?.commandLayer !== undefined)
            .flatMap((name) => pluginsOf(name, loaded()[name]).map((plugin) => ({ name, plugin }))),
        run: (name, action) => attempt(handlerOf(loaded()[name]?.bindings?.[action]), loaded()[name], []),
        /** The texts in a property of a Spoon. One that a function gives has no `text` here, as the function is not called. */
        texts: (spoon, property) => textsOf(spoon, property).map(([name, text]) => ({ name, ...(typeof text === "string" ? { text } : {}) })),
        /** One of these texts. Its function is called now. */
        text(spoon, property, name) {
            const [, text] = textsOf(spoon, property).find(([each]) => each === name) ?? []
            return typeof text === "string" ? { found: true, value: text } : attempt(text, undefined, [])
        },
        call: (name, method, args) => attempt(loaded()[name]?.[method], loaded()[name], args),
    },
})

module.exports = Object.assign(service, { handlerOf, actionsOf })
