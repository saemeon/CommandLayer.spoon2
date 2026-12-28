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

module.exports = () => ({
    spoons: {
        // `Object.keys(hs.spoons)` is exactly the loaded Spoons; a Spoon's actions are its `bindings`.
        list: () => Object.keys(loaded()).sort().map((name) => {
            const bindings = loaded()[name]?.bindings
            const actions = Object.keys(bindings && typeof bindings === "object" ? bindings : {})
                .filter((action) => typeof bindings[action]?.pressed === "function")
                .map((action) => ({ name: action, message: typeof bindings[action].message === "string" ? bindings[action].message : "" }))
            return { name, actions }
        }),
        run: (name, action) => attempt(loaded()[name]?.bindings?.[action]?.pressed, loaded()[name], []),
        call: (name, method, args) => attempt(loaded()[name]?.[method], loaded()[name], args),
    },
})
