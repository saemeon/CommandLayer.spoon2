// The file that is open in the window in front, as its app tells macOS through Accessibility.

"use strict"

// Reading blocks the launcher, and macOS waits about 6 seconds for a hung application.
const TIMEOUT = 0.1

/**
 * Reads the path in a `file:` address.
 * @param {any} address What an app gives as AXDocument: also a web address, an empty text or nothing
 * @returns {string | null} null for everything that is no file of this Mac
 */
function pathOf(address) {
    const [, encoded] = typeof address === "string" && /^file:\/\/(?:localhost)?(\/.*)$/i.exec(address) || []
    if (!encoded) return null
    try {
        const path = decodeURIComponent(encoded)
        return path.length > 1 ? path.replace(/\/$/, "") : path
    } catch {
        return null
    }
}

function readAddress() {
    const app = hs.application.frontmost()
    if (!app || app.pid === hs.appinfo.pid) return null
    return hs.ax.applicationElement(app)?.attributeValue("AXFocusedWindow")?.attributeValue("AXDocument")
}

module.exports = Object.assign(() => ({
    /** @returns {string | null} */
    openDocument() {
        // The timeout is one for the whole of Hammerspoon, and 0 is macOS's own.
        const before = hs.accessibilityTimeout
        hs.accessibilityTimeout = before > 0 ? Math.min(before, TIMEOUT) : TIMEOUT
        let path
        try { path = pathOf(readAddress()) } finally { hs.accessibilityTimeout = before }
        // A terminal gives the folder it is in. A document that macOS keeps as a folder has a type of its own.
        const isFile = path && hs.fs.exists(path) && !["public.folder", "public.volume"].includes(hs.fs.fileUTI(path) ?? "public.folder")
        return isFile ? path : null
    },
}), { pathOf })
