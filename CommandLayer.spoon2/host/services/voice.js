// macOS's dictation in the launcher's own search field.

"use strict"

// The item's name in the languages of macOS that write it with Latin letters. It is "Start
// Dictation" or "Stop Dictation".
const DICTATION = /dictat|diktat|dictée|dictado|ditado|dettatura/i

// The item's name while dictation is on, in the same languages.
const STOP = /stop|beenden|arrêter|detener|interromp|parar|termina/i

const ourselves = () => hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
const field = () => hs.ax.applicationElement(ourselves())?.attributeValue("AXFocusedUIElement") ?? null

/** @type {{ placeholder: any } | null} The field that dictation was started for */
let started = null

function item() {
    for (const menu of ourselves()?.getMenuItems() ?? []) {
        const found = (menu.items ?? []).find(({ title = "" }) => DICTATION.test(title))
        if (found) return { menu: menu.title, title: found.title, enabled: found.enabled === true }
    }
    return null
}

const choose = ({ menu, title, enabled }) => enabled && ourselves()?.selectMenuItemByPath([menu, title]) === true

module.exports = () => ({
    voice: {
        /**
         * Starts dictation with the item in the Edit menu of Hammerspoon 2.
         * @returns {boolean} false while no text field can take it, or while macOS says that it is on already
         */
        start() {
            const found = item()
            if (!found || !choose(found)) return false
            // Left on by a field that is gone: this was the way to stop it.
            if (STOP.test(found.title)) return false
            started = { placeholder: field()?.attributeValue("AXPlaceholderValue") }
            return true
        },
        stop() {
            const found = item()
            if (found && STOP.test(found.title)) choose(found)
        },
        /**
         * What the field for which dictation was started holds now.
         * @returns {string | null} null when it now asks for something else
         */
        text() {
            const now = field()
            return started && now && now.attributeValue("AXPlaceholderValue") === started.placeholder ? String(now.attributeValue("AXValue") ?? "") : null
        },
    },
})
