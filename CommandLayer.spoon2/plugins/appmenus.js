/**
 * The menu items of an app are in the first list while that app is in front. To have one there always, press `cmd+k` on it and pick `Add to Favorites`. It then works from any app, and starts its own app if that is not running. `Set Keybinding…` gives it a key.
 *
 * ```launcher
 * # A menu item of the app in front is found by its name
 * type slide
 * ```
 *
 * For several items of an app, name the app in `settings.json`. This lists the File menu of Finder down to the first separator, two sections of it for TextEdit, and two single items of Brave:
 *
 * ```json
 * "appmenus.apps": [
 *     { "app": "com.apple.finder" },
 *     { "app": "com.apple.TextEdit", "sections": 2 },
 *     { "app": "com.brave.Browser", "items": ["New Private Window with Tor", "Reopen Closed Tab"] }
 * ]
 * ```
 *
 * - `sections` takes more of the menu, `menus` names other menus, and `items` names single items of the File menu, or of the menus in `menus`.
 * - Items in a submenu, and those that cannot be chosen from another app, are left out.
 * - The app has to run once after each reload before its items are there. A pick starts it again if it was closed.
 *
 * ## Recent documents of an app
 *
 * `Open Recent…` lists the documents that an app opened last. It is under `cmd+k` on an app that runs, also when it is not in front. On its own it takes the app in front.
 *
 * The list is the one of the app's own File menu, "Open Recent". It is not there for:
 * - an app that does not run. macOS keeps such a list for many apps, but it lets no other app read it without Full Disk Access. Spotlight knows when a file was opened, but not with which app.
 * - an app without that submenu in its File menu, such as Finder, which has Recent Folders under Go.
 * - an app in a language other than English, German, French, Spanish, Italian, Portuguese or Dutch, as the submenu is found by its name.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Copying says "Copied".
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `menu`.
 * - `appmenus.select` with `{ app, path }`, `appmenus.openRecent` with `{ app }` (an item or a bundle id).
 */

// The menu bar items of the app in front, as rows.

"use strict"

const SELECT_SECONDS = 0.08
const SELECT_TRIES = 12
const FILE_MENU = 2
// An app that starts first has its menus only after some seconds.
const START_TRIES = 125
// The submenu of the documents opened last, in English, the Romance languages, Dutch and German.
const RECENT = /recent|récent|recien|zuletzt|benutzte/i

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

/**
 * Finds the documents that the File menu of an app lists as opened last.
 * @param {{ title: string, items?: any[] }[]} menus The File menu alone
 * @returns {{ title: string, path: string[] }[]}
 */
function recentDocuments(menus) {
    for (const menu of menus) {
        const recent = menu.items?.find((item) => item.items && RECENT.test(item.title))
        if (!recent) continue
        // The last item, below a line, empties the list.
        const last = recent.items.at(-1)
        const isClear = last && recent.items.at(-2)?.section !== last.section
        return (isClear ? recent.items.slice(0, -1) : recent.items).filter((item) => !item.items && item.enabled !== false)
            .map(({ title }) => ({ title, path: [menu.title, recent.title, title] }))
    }
    return []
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
        return (hit?.items ?? []).map((item) => rowOf(name, app, item))
    }

    function rowOf(name, app, item) {
        return {
            kind: "menu", id: `${app}:${item.path.join(">")}`, label: item.title, app, path: item.path, icon: { app },
            args: { menu: { kind: "menu", id: `${app}:${item.path.join(">")}`, label: item.title, app, path: item.path } },
            description: [[name, ...item.path.slice(0, -1)].filter(Boolean).join(" ▸ "), item.shortcut].filter(Boolean).join(" · "), command: "appmenus.select",
        }
    }

    // The menus of the chosen apps, which are few: 3 to 9 ms for one app's File menu.
    /** @type {Map<string, any[]>} Their rows by bundle id */
    const chosen = new Map()
    let waiting = false

    function readChosen() {
        if (waiting) return
        waiting = true
        cl.host.after(0.05, () => {
            waiting = false
            const before = JSON.stringify([...chosen])
            const running = cl.host.applications.running()
            for (const { app, menus, items, sections = 1 } of cl.setting("apps")) {
                // The File menu is the third one, after Apple's and the app's own, in every language.
                const found = cl.host.menus.items(app, (title, place) => menus ? menus.includes(title) : place === FILE_MENU)
                    .flatMap((menu) => (menu.items ?? []).map((item) => ({ ...item, path: [menu.title, item.title] })))
                const name = running.find((each) => each.id === app)?.name ?? ""
                // Without its menus the app is not running: what it had before stays, and a pick starts it.
                if (found.length) chosen.set(app, found.filter((item) => !item.items && (items ? items.includes(item.title) : item.enabled !== false && (item.section ?? 0) < sections)).map((item) => rowOf(name, app, item)))
            }
            if (JSON.stringify([...chosen]) !== before) cl.invalidate("appmenus.chosen")
        })
    }

    function chosenRows(query, ctx) {
        const apps = cl.setting("apps")
        if (!apps.length) return []
        readChosen()
        return apps.filter(({ app }) => app !== ctx.frontmostAppID).flatMap(({ app }) => chosen.get(app) ?? [])
    }

    // Read from the app's own menu: Spotlight knows when a file was opened, and not with which app.
    function recentRows({ app }) {
        const id = app?.id ?? app
        return recentDocuments(cl.host.menus.items(id, (title, place) => place === FILE_MENU)).map((item) => rowOf(app?.label ?? "", id, item))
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
        name: "appmenus", displayName: "App Menus", version: "0.1.1",
        description: "Finds a menu item of the app in front by its name and picks it, or copies its path. Opens a recent document of an app that has such a menu. Needs the permission to control other apps.",
        categories: ["Apps and Windows"],
        permissions: { "Control of Other Apps": "to read and pick the menu items" },
        configuration: {
            maxDepth: { type: "number", default: 3, description: "How deep submenus are followed." },
            skipMenus: { type: "array", items: { type: "string" }, default: ["Apple", "Services"], description: "Menus that are not listed, by title." },
            cacheSeconds: { type: "number", default: 30, description: "How long an app's menus are kept before they are read again." },
            apps: {
                category: "Search", type: "array", default: [], description: "Apps whose menu items are always in the first list, not only while the app is in front.",
                items: {
                    type: "object", additionalProperties: false, required: ["app"],
                    properties: {
                        app: { type: "string", description: "The app's bundle id, such as com.apple.finder." },
                        menus: { type: "array", items: { type: "string" }, description: "The menus to take, by title. Without it the File menu." },
                        sections: { type: "integer", minimum: 1, description: "How many sections of each menu to take, from the top. Without it the first one." },
                        items: { type: "array", items: { type: "string" }, description: "Only these items, by title. From any section. Without it what can be chosen from another app." },
                    },
                },
            },
            maxItems: { type: "number", default: 400, description: "At most this many menu items from one app." },
        },
        commands: [
            // By id with `app` and `path`, for a key; or with a menu row.
            { id: "appmenus.select", title: "Select Menu Item", category: "App Menus", icon: { symbol: "filemenu.and.selection" }, args: { menu: { kind: "menu", pick: "appmenus", optional: true } }, run: select },
            {
                id: "appmenus.openRecent", title: "Open Recent…", description: "Lists the documents that an app opened last.", category: "App Menus", keywords: ["documents", "files", "last"], icon: { symbol: "clock.arrow.circlepath" },
                args: {
                    app: { kind: "app", when: "viewItem == 'app' && appRunning", current: "frontmostApp", preferCurrent: true },
                    document: { options: recentRows, placeholder: "Which document", empty: "No recent documents in the File menu of this app" },
                },
                run: ({ document }) => select({ menu: document }),
            },
            {
                id: "appmenus.copyMenuPath", title: "Copy Menu Path", category: "App Menus", icon: { symbol: "doc.on.doc" }, palette: false, args: { menu: { kind: "menu" } },
                run: ({ menu }) => cl.executeCommand("system.copy", { text: menu.path.join(" > ") }),
            },
        ],
        sources: {
            appmenus: { mode: "list", kinds: ["menu"], pickers: ["root", "menus"], uses: ["frontmostAppID", "frontmostAppName"], rows },
            "appmenus.chosen": { mode: "list", kinds: ["menu"], pickers: ["root"], uses: ["frontmostAppID"], rows: chosenRows },
        },
        pickers: [{ name: "menus", description: "The menu items of the app in front, to find and pick one without the mouse.", title: "App Menus", placeholder: "Choose a menu item of the app in front", empty: "No menu items" }],
    }
}

module.exports = Object.assign(plugin, { flattenMenus, recentDocuments })
