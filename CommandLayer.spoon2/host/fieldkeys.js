// The keys that the launcher shares with its search field, such as space: each press is looked at, and goes to
// the field unless the launcher takes it. It needs the permission to control other apps, as a hotkey would take the key always.

"use strict"

const CODES = { space: 49, backspace: 51, left: 123, right: 124 }
const MODIFIERS = ["cmd", "alt", "ctrl", "shift"]

/** What is in the search field, or nothing when the focus is elsewhere. */
function readField() {
    const own = hs.application.fromPID(hs.appinfo.pid)
    const field = own && hs.ax.applicationElement(own)?.attributeValue("AXFocusedUIElement")
    const text = field?.attributeValue("AXValue")
    const range = field?.attributeValue("AXSelectedTextRange")
    return typeof text === "string" && range ? { text, from: range.location, length: range.length } : null
}

/**
 * Watches these keys until `stop()`.
 * @param {string[]} keys
 * @param {(key: string, field: { text: string, from: number, length: number }) => boolean} onKey Whether the launcher took it
 * @returns {{ stop: () => void } | null} Null when macOS does not let Hammerspoon watch
 */
function watch(keys, onKey) {
    const { keyDown, keyUp } = hs.eventtap.eventTypes
    const names = new Map(keys.map((key) => [CODES[key], key]))
    // A key that is held goes on where it went first, so moving through a text does not end in a list of actions.
    /** @type {Map<number, boolean>} */
    const held = new Map()
    const watcher = hs.permissions.checkAccessibility() ? hs.eventtap.addWatcher([keyDown, keyUp], (event) => {
        const { keyCode, code } = event
        const key = names.get(keyCode)
        if (key === undefined) return hs.eventtap.emit
        if (code === keyUp) {
            held.delete(keyCode)
            return hs.eventtap.emit
        }
        if (!held.has(keyCode)) {
            const field = event.flags.some((flag) => MODIFIERS.includes(flag)) ? null : readField()
            held.set(keyCode, field !== null && onKey(key, field))
        }
        return held.get(keyCode) ? hs.eventtap.consume : hs.eventtap.emit
    }) : null
    watcher?.start()
    return watcher && { stop: () => hs.eventtap.removeWatcher(watcher) }
}

module.exports = { watch }
