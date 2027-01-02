// Presses a key in the app in front, after the launcher has closed.

"use strict"

// How long a key waits for the modifiers of the key that asked for it to be let go.
const RELEASE_SECONDS = 0.05
const RELEASE_TRIES = 40

/**
 * A key reaches the app that had focus only after the launcher has closed. A password field
 * has its Secure Input back only then too, and the key is dropped. The host is asked at that
 * moment, as the context key keeps the value it was first read with. The key exists only
 * while the plugin `secureinput` is on. `blocked` says what did not happen.
 * Bound to a key of its own, a command starts with that key's modifiers still down, and some
 * apps add them to the key: it waits for up to two seconds.
 * `done` is told whether the key was pressed.
 * @param {any} cl
 */
const pressing = (cl) => {
    const press = (modifiers, key, blocked, ctx, done = (/** @type {boolean} */ _isPressed) => {}, seconds = 0.1, tries = RELEASE_TRIES) => cl.host.after(seconds, () => {
        if (tries > 0 && cl.host.heldModifiers?.().length) { press(modifiers, key, blocked, ctx, done, RELEASE_SECONDS, tries - 1); return }
        const held = "secureInput" in ctx ? cl.host.secureInput() : null
        if (held) cl.alert(`${blocked}: Secure Input is on${held.app ? ` in ${held.app}` : ""}`)
        else cl.host.keyStroke(modifiers, key)
        done(!held)
    })
    return press
}

module.exports = { pressing }
