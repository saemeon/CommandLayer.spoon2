// The menu bar items of the app in front, as rows.

"use strict"

const SELECT_SECONDS = 0.08
const SELECT_TRIES = 12
// An app that starts first has its menus only after some seconds.
const START_TRIES = 125

/**
 * Lists the items of a menu tree that can be chosen, each with the path of titles to it.
 * @param {{ title: string, enabled?: boolean, shortcut?: string, items?: any[] }[]} menus
 * @param {{ maxDepth: number, maxItems: number, skip: string[] }} limits `skip` names menus that are left out
 * @returns {{ title: string, path: string[], shortcut?: string }[]}
 */
function flattenMenus(menus, limits) {
    const found = []
    const walk = (nodes, trail, depth) => {
        if (depth > limits.maxDepth) return
        for (const node of nodes ?? []) {
            if (found.length >= limits.maxItems) return
            if (!node.title) continue
            // A menu is skipped by its title wherever it is: Services is inside the app's own menu.
            if (limits.skip.includes(node.title) && (depth === 1 || node.items?.length)) continue
            const path = [...trail, node.title]
            if (node.items?.length) walk(node.items, path, depth + 1)
            else if (node.enabled !== false && depth > 1) found.push({ title: node.title, path, ...(node.shortcut ? { shortcut: node.shortcut } : {}) })
        }
    }
    walk(menus, [], 1)
    return found
}

function plugin(cl) {
    /** @type {Map<string, { items: { title: string, path: string[], shortcut?: string }[], at: number }>} By bundle id */
    const kept = new Map()
    const pending = new Set()

    // Reading an app's menus blocks, so it starts a moment after the picker is on screen and
    // the rows arrive late. The last answer is shown meanwhile.
    function refresh(app) {
        if (pending.has(app)) return
        pending.add(app)
        cl.host.after(0.05, () => {
            pending.delete(app)
            const limits = { maxDepth: cl.setting("maxDepth"), maxItems: cl.setting("maxItems"), skip: cl.setting("skipMenus") }
            const items = flattenMenus(cl.host.menus.items(app), limits)
            const before = kept.get(app)
            kept.set(app, { items, at: cl.host.now() })
            if (JSON.stringify(before?.items) !== JSON.stringify(items)) cl.invalidate("appmenus")
        })
    }

    function rows(query, ctx) {
        const app = ctx.frontmostAppID
        if (!app) return []
        const hit = kept.get(app)
        if (!hit || cl.host.now() - hit.at > cl.setting("cacheSeconds") * 1000) refresh(app)
        const name = ctx.frontmostAppName ?? ""
        return (hit?.items ?? []).map((item) => ({
            kind: "menu", id: `${app}:${item.path.join(">")}`, label: item.title, app, path: item.path, icon: { app },
            args: { menu: { kind: "menu", id: `${app}:${item.path.join(">")}`, label: item.title, app, path: item.path } },
            description: [[name, ...item.path.slice(0, -1)].filter(Boolean).join(" ▸ "), item.shortcut].filter(Boolean).join(" · "), command: "appmenus.select",
        }))
    }

    // The app has to be in front before one of its menu items can be chosen, and how long that
    // takes varies: the item is tried again for up to a second.
    async function select({ menu, app = menu?.app, path = menu?.path }) {
        if (!app || !Array.isArray(path)) return
        const isRunning = cl.host.menus.activate(app)
        if (!isRunning) await cl.executeCommand("system.open", { bundle: app })
        const attempt = (left) => cl.host.after(SELECT_SECONDS, () => {
            if (cl.host.menus.select(app, path)) return
            if (left > 1) attempt(left - 1)
            else cl.alert("Menu item unavailable")
        })
        attempt(isRunning ? SELECT_TRIES : START_TRIES)
    }

    return {
        name: "appmenus", displayName: "App Menus",
        description: "Finds any menu item of the app in front by name, and picks it. Copies the path of a menu item too. Reads the menus through macOS's accessibility interface.",
        configuration: {
            maxDepth: { type: "number", default: 3, description: "How deep submenus are followed." },
            skipMenus: { type: "array", items: { type: "string" }, default: ["Apple", "Services"], description: "Menus that are not listed, by title." },
            cacheSeconds: { type: "number", default: 30, description: "How long an app's menus are kept before they are read again." },
            maxItems: { type: "number", default: 400, description: "At most this many menu items from one app." },
        },
        commands: [
            // By id with `app` and `path`, for a key; or with a menu row.
            { id: "appmenus.select", title: "Select Menu Item", category: "App Menus", icon: { symbol: "filemenu.and.selection" }, args: { menu: { kind: "menu", pick: "appmenus", optional: true } }, run: select },
            {
                id: "appmenus.copyMenuPath", title: "Copy Menu Path", category: "App Menus", icon: { symbol: "doc.on.doc" }, palette: false, args: { menu: { kind: "menu" } },
                run: ({ menu }) => cl.host.clipboard.write(menu.path.join(" > ")),
            },
        ],
        sources: {
            appmenus: { mode: "list", kinds: ["menu"], pickers: ["root", "menus"], uses: ["frontmostAppID", "frontmostAppName"], rows },
        },
        pickers: [{ name: "menus", description: "The menu items of the app in front, to find and pick one without the mouse.", title: "App Menus", prefix: "menus ", placeholder: "Choose a menu item of the app in front", empty: "No menu items" }],
    }
}

module.exports = Object.assign(plugin, { flattenMenus })
