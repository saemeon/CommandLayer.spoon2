// macOS's dictation in the launcher's own search field.

"use strict"

// The item's name in the languages of macOS that write it with Latin letters. It is "Start
// Dictation" or "Stop Dictation".
const DICTATION = /dictat|diktat|dictée|dictado|ditado|dettatura/i

const ourselves = () => hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
const field = () => hs.ax.applicationElement(ourselves())?.attributeValue("AXFocusedUIElement") ?? null

/** @type {{ path: string[], placeholder: any } | null} What `dictate` started: the item's name before, and the field it is for */
let started = null

module.exports = () => ({
    voice: {
        /**
         * Chooses the dictation item in the Edit menu of Hammerspoon 2, which starts or stops it.
         * @returns {boolean} false while no text field can take it
         */
        dictate() {
            const app = ourselves()
            for (const menu of app?.getMenuItems() ?? []) {
                const item = (menu.items ?? []).find(({ title = "" }) => DICTATION.test(title))
                if (!item) continue
                const path = [menu.title, item.title]
                if (item.enabled !== true || !app.selectMenuItemByPath(path)) return false
                started = { path, placeholder: field()?.attributeValue("AXPlaceholderValue") }
                return true
            }
            return false
        },
        // While dictation is on, the item has its other name.
        isOn: () => started !== null && !ourselves()?.findMenuItemByPath(started.path),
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
