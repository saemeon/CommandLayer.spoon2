// The menu bar of a running application, as plain data.

"use strict"

/**
 * Copies a menu tree into plain objects.
 * @param {(HSApplicationMenu | HSApplicationMenuItem)[] | null | undefined} nodes
 * @returns {{ title: string, enabled: boolean, separator: boolean, items?: any[] }[]}
 */
function plainMenus(nodes) {
    return (nodes ?? []).map((node) => {
        const item = /** @type {HSApplicationMenuItem} */ (node)
        const plain = { title: item.title ?? "", enabled: item.enabled !== false, separator: item.isSeparator === true }
        return item.items ? { ...plain, items: plainMenus(item.items) } : plain
    })
}

module.exports = (host) => ({
    menus: {
        // Blocks while the application answers: 100 to 570 ms as measured.
        items: (bundleId) => plainMenus(hs.application.matchingBundleID(bundleId)?.getMenuItems()),
        // Brings the application to the front; false when it is not running.
        activate: (bundleId) => hs.application.matchingBundleID(bundleId)?.activate() ?? false,
        // False until the item can be chosen: an app that is still coming to the front has its items disabled.
        select: (bundleId, path) => {
            const app = hs.application.matchingBundleID(bundleId)
            if (!app || hs.application.frontmost()?.bundleID !== bundleId) return false
            return app.findMenuItemByPath(path)?.enabled === true && app.selectMenuItemByPath(path)
        },
    },
})
