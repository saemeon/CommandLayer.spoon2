// The menu bar of a running application, as plain data.

"use strict"

// An application that never ends, or answers slowly, gives what was read until then.
const MAX_NODES = 4000
const MAX_MS = 3000

// The bits of AXMenuItemCmdModifiers, in the order macOS writes them. Command is there unless bit 8 says no.
/** @type {[number, string][]} */
const MODIFIERS = [[16, "fn "], [4, "⌃"], [2, "⌥"], [1, "⇧"]]
const NO_COMMAND = 8

// The keys that have no letter, by key code.
const KEYS = {
    36: "↩", 48: "⇥", 49: "Space", 51: "⌫", 53: "⎋", 76: "⌅", 115: "↖", 116: "⇞", 117: "⌦", 119: "↘", 121: "⇟",
    123: "←", 124: "→", 125: "↓", 126: "↑", 122: "F1", 120: "F2", 99: "F3", 118: "F4", 96: "F5", 97: "F6", 98: "F7",
    100: "F8", 101: "F9", 109: "F10", 103: "F11", 111: "F12",
}

/**
 * Writes the shortcut of a menu item as its menu shows it.
 * @param {{ attributeValue: (name: string) => any }} item
 * @returns {string | undefined} Such as `⇧⌘N`; undefined when it has none
 */
function shortcutOf(item) {
    const char = item.attributeValue("AXMenuItemCmdChar")
    const key = KEYS[item.attributeValue("AXMenuItemCmdVirtualKey")] ?? (char === " " ? "Space" : char)
    // A control character or one of Apple's private ones has no picture.
    if (!key) return undefined
    const code = key.charCodeAt(0)
    if (code < 32 || code === 127 || (code >= 0xf700 && code <= 0xf8ff)) return undefined
    const held = item.attributeValue("AXMenuItemCmdModifiers") ?? 0
    return `${MODIFIERS.filter(([bit]) => held & bit).map(([, sign]) => sign).join("")}${held & NO_COMMAND ? "" : "⌘"}${key}`
}

/**
 * Copies a menu bar into plain objects.
 * @param {any} bar The element of the menu bar
 * @param {() => number} now
 * @param {(title: string, place: number) => boolean} [wanted] Which menus of the bar are read, by title and place from 0
 * @returns {{ title: string, enabled: boolean, shortcut?: string, section?: number, items?: any[] }[]} A separator has no title; `section` counts those before
 */
function readMenus(bar, now, wanted = () => true) {
    const until = now() + MAX_MS
    let nodes = 0
    const read = (parent) => {
        const found = []
        let section = 0
        for (const [place, item] of parent.children().entries()) {
            if (++nodes > MAX_NODES || now() > until) break
            const title = item.attributeValue("AXTitle") ?? ""
            if (!title) section++
            if (!title || (parent === bar && !wanted(title, place))) continue
            const plain = { title, enabled: item.attributeValue("AXEnabled") !== false, ...(section ? { section } : {}) }
            const [menu] = item.children()
            const shortcut = menu ? undefined : shortcutOf(item)
            found.push(menu ? { ...plain, items: read(menu) } : shortcut ? { ...plain, shortcut } : plain)
        }
        return found
    }
    return read(bar)
}

module.exports = Object.assign((host) => ({
    menus: {
        // Blocks while the application answers: 80 to 170 ms as measured.
        items: (bundleId, wanted) => {
            const app = hs.application.matchingBundleID(bundleId)
            const bar = app && hs.ax.applicationElement(app)?.attributeValue("AXMenuBar")
            return bar ? readMenus(bar, host.now, wanted) : []
        },
        // Brings the application to the front; false when it is not running.
        activate: (bundleId) => hs.application.matchingBundleID(bundleId)?.activate() ?? false,
        // False until the item can be chosen: an app that is still coming to the front has its items disabled.
        select: (bundleId, path) => {
            const app = hs.application.matchingBundleID(bundleId)
            if (!app || hs.application.frontmost()?.bundleID !== bundleId) return false
            return app.findMenuItemByPath(path)?.enabled === true && app.selectMenuItemByPath(path)
        },
    },
}), { readMenus, shortcutOf })
