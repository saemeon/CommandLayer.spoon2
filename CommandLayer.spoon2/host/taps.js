// Watches for a modifier that is tapped alone. It only listens, so every key still reaches its app.

"use strict"

const tapsModule = require("../core/taps.js")

/**
 * Watches until `stop()`. It gets every key press, in order, since that is how it knows that a modifier was
 * used for another key. It looks at no key but the modifiers. macOS tells it nothing while Secure Input is on.
 * @param {string[]} taps
 * @param {(tap: string) => void} onTap
 * @returns {{ stop: () => void } | null} Null when macOS does not let Hammerspoon watch
 */
function watch(taps, onTap) {
    const { flagsChanged, keyDown, leftMouseDown, rightMouseDown, otherMouseDown } = hs.eventtap.eventTypes
    const finder = tapsModule.create(taps, onTap)
    const watcher = hs.permissions.checkAccessibility() ? hs.eventtap.addWatcher([flagsChanged, keyDown, leftMouseDown, rightMouseDown, otherMouseDown], (event) => {
        if (event.code === flagsChanged) finder.held(event.flags, Date.now())
        else finder.other()
        return hs.eventtap.emit
    }, true) : null
    watcher?.start()
    return watcher && { stop: () => hs.eventtap.removeWatcher(watcher) }
}

module.exports = { watch }
