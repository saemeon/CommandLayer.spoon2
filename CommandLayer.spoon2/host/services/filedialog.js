// The Open or Save dialog of the app in front, and the field "Go to the folder" of macOS in it,
// through Accessibility.

"use strict"

// The identifiers that macOS gives its dialogs and that field, the same in every language.
const PANELS = ["open-panel", "save-panel"]
const FIELD = "PathTextField"
// Reading blocks the launcher, and macOS waits about 6 seconds for a hung application.
const TIMEOUT = 0.25

const identifierOf = (element) => element?.attributeValue("AXIdentifier")

/**
 * Runs `read` with a short timeout, which is one for the whole of Hammerspoon.
 * @template T
 * @param {() => T} read
 * @returns {T}
 */
function quickly(read) {
    const before = hs.accessibilityTimeout
    hs.accessibilityTimeout = before > 0 ? Math.min(before, TIMEOUT) : TIMEOUT
    try { return read() } finally { hs.accessibilityTimeout = before }
}

function frontApp() {
    const app = hs.application.frontmost()
    return app && app.pid !== hs.appinfo.pid ? hs.ax.applicationElement(app) : null
}

function focusedField() {
    const field = frontApp()?.attributeValue("AXFocusedUIElement")
    return identifierOf(field) === FIELD ? field : null
}

module.exports = Object.assign(() => ({
    fileDialog: {
        /** Whether the window in front is an Open or Save dialog, or has one as a sheet. */
        isOpen: () => quickly(() => {
            const window = frontApp()?.attributeValue("AXFocusedWindow")
            if (!window) return false
            return PANELS.includes(identifierOf(window)) || window.children().some((child) => child.role === "AXSheet" && PANELS.includes(identifierOf(child)))
        }),
        /** What is in the field "Go to the folder", or null while that field does not have the focus. */
        pathField: () => quickly(() => { const field = focusedField(); return field ? String(field.attributeValue("AXValue") ?? "") : null }),
        // Typed and not set, since macOS looks for the folder as one types.
        type: (text) => hs.eventtap.keyStrokesAsync(text),
    },
}), { quickly })
