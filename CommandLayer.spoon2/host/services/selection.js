// The text selected in the application in front, through Accessibility.

"use strict"

// Reading blocks the launcher, and macOS waits about 6 seconds for a hung application.
const TIMEOUT = 0.1
const SECURE = "AXSecureTextField"

/**
 * Reads the selected text of the focused element only: walking the tree is what stalls.
 * @returns {string | null} null for a password field, and for an element that does not say what it is
 */
function readSelection() {
    const app = hs.application.frontmost()
    // In Hammerspoon itself the focused element is the launcher's own text field.
    if (!app || app.pid === hs.appinfo.pid) return null
    const focused = hs.ax.applicationElement(app)?.attributeValue("AXFocusedUIElement")
    const role = focused?.role
    if (!role || role === SECURE || focused.subrole === SECURE) return null
    const text = focused.attributeValue("AXSelectedText")
    return typeof text === "string" ? text : null
}

module.exports = () => ({
    selection: {
        // Never through the clipboard. An application that gives no AXSelectedText has no selection.
        read() {
            // On while a password is typed, also in an application that does not mark the field.
            if (hs.eventtap.isSecureInputEnabled()) return null
            // The timeout is one for the whole of Hammerspoon, and 0 is macOS's own.
            const before = hs.accessibilityTimeout
            hs.accessibilityTimeout = before > 0 ? Math.min(before, TIMEOUT) : TIMEOUT
            try {
                return readSelection()
            } finally {
                hs.accessibilityTimeout = before
            }
        },
    },
})
