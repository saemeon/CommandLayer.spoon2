// macOS's dictation in the launcher's own search field.

"use strict"

// The item's name in the languages of macOS that write it with Latin letters. It is "Start
// Dictation" or "Stop Dictation".
const DICTATION = /dictat|diktat|dictée|dictado|ditado|dettatura/i

module.exports = () => ({
    voice: {
        /**
         * Chooses the dictation item in the Edit menu of Hammerspoon 2, which starts or stops it.
         * @returns {boolean} false while no text field can take it
         */
        dictate() {
            const app = hs.application.matchingBundleID(hs.appinfo.bundleIdentifier)
            for (const menu of app?.getMenuItems() ?? []) {
                const item = (menu.items ?? []).find(({ title = "" }) => DICTATION.test(title))
                if (item) return item.enabled === true && app.selectMenuItemByPath([menu.title, item.title])
            }
            return false
        },
    },
})
