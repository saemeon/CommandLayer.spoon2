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
 * The plugin a Spoon brings for the launcher in its field `commandLayer`: a declaration, or a
 * function that gets `cl` and returns it.
 * @param {string} name The Spoon's name, for the message of a mistake
 * @param {any} spoon
 */
const pluginOf = (name, spoon) => (cl) => {
    let made
    try {
        made = typeof spoon.commandLayer === "function" ? spoon.commandLayer(cl) : spoon.commandLayer
    } catch (error) {
        throw new Error(`the Spoon ${name}: ${error?.message ?? error}`, { cause: error })
    }
    if (typeof made?.name !== "string" || !made.name) throw new Error(`the Spoon ${name}: commandLayer must give a plugin with a name`)
    return made
}

// `value` is what the function returned, which may be a promise that fails later.
const service = () => ({
    spoons: {
        // `Object.keys(hs.spoons)` is exactly the loaded Spoons; a Spoon's actions are its `bindings`.
        list: () => Object.keys(loaded()).sort().map((name) => ({ name, actions: actionsOf(loaded()[name]?.bindings) })),
        withPlugin: () => Object.keys(loaded()).sort().filter((name) => loaded()[name]?.commandLayer !== undefined)
            .map((name) => ({ name, plugin: pluginOf(name, loaded()[name]) })),
        run: (name, action) => attempt(handlerOf(loaded()[name]?.bindings?.[action]), loaded()[name], []),
        call: (name, method, args) => attempt(loaded()[name]?.[method], loaded()[name], args),
    },
})

module.exports = Object.assign(service, { handlerOf, actionsOf })
