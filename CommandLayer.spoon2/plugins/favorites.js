/**
 * ```launcher
 * # The favorites are at the top of the first list
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `isFavorite`, `canBeFavorite`.
 * - `favorites.add`, `favorites.remove`, `favorites.moveUp` and `favorites.moveDown` with `{ row }`, through `settingswindow.set`. A write loads the settings again and closes the launcher, so a move is written once the launcher has closed, or when the plugin is unloaded; what a row runs is worked out in `lib/whatruns.js`. A row can be a favorite, and have a keybinding, when it has a `path` or names its item in `args`, as `args: { pane: { kind, id, url, label } }`; a row that is gone tomorrow, such as a window, does neither.
 */

// Rows the person keeps at the top of the first list.

"use strict"

const { whatRuns, rowFor } = require("../lib/whatruns.js")

const CLOSED_SECONDS = 0.3

module.exports = (cl) => {
    // As it is kept: a list is opened by its name.
    function entryOf(row) {
        const what = /** @type {any} */ (whatRuns(cl, row))
        if (!what) return null
        return what.name ? { command: "quickOpen", args: { picker: what.name } } : what
    }
    const idOf = ({ command, args }) => JSON.stringify([command, args ?? null])

    // Writing the settings loads them again, which closes the launcher. So a new order is kept here
    // while the launcher is open, and written once it has closed.
    /** @type {any[] | null} */
    let moved = null
    let isWaiting = false
    const kept = () => moved ?? cl.setting("commands")

    const entries = () => kept().map((entry) => typeof entry === "string" ? { command: entry } : entry)
    const isKept = (row) => { const entry = entryOf(row); return entry !== null && entries().some((each) => idOf(each) === idOf(entry)) }

    function write(value) {
        moved = null
        return cl.executeCommand("settingswindow.set", { key: "favorites.commands", value: value.length ? value : null })
    }

    function writeOnceClosed() {
        isWaiting = false
        if (!moved) return undefined
        if (!cl.isOpen()) return write(moved)
        isWaiting = true
        cl.host.after(CLOSED_SECONDS, writeOnceClosed)
        return undefined
    }

    const shown = (entry) => rowFor(cl, entry, `favorite:${idOf(entry)}`)

    /** @param {number} step -1 for up, 1 for down. At the ends nothing happens. */
    function move(row, step) {
        const all = entries()
        const from = all.findIndex((each) => idOf(each) === idOf(entryOf(row)))
        // One that has no row, as its plugin is off, would look like a step that did nothing.
        let to = from + step
        while (all[to] && !shown(all[to])) to += step
        if (from < 0 || !all[to]) return undefined
        const next = [...kept()]
        next.splice(to, 0, ...next.splice(from, 1))
        moved = next
        cl.invalidate("favorites")
        return isWaiting ? undefined : writeOnceClosed()
    }

    async function add({ row }) {
        const entry = entryOf(row)
        const command = cl.getCommands().find((each) => each.id === entry.command)
        // The name is kept where the command alone does not say what it is for.
        const own = entry.args && !Object.values(entry.args).some((value) => value?.label) && !entry.args.picker && row.label !== command?.title
        const usual = entry.command === "quickOpen" ? "magnifyingglass" : command?.icon?.symbol
        const icon = row.icon?.app ? { icon: { app: row.icon.app } } : row.icon?.symbol && row.icon.symbol !== usual ? { icon: { symbol: row.icon.symbol } } : {}
        await write([...entries(), entry.args ? { ...entry, ...(own ? { title: row.label } : {}), ...icon } : entry.command])
        cl.alert(`Added to Favorites: ${row.label}`)
    }

    return {
        name: "favorites", displayName: "Favorites", version: "0.1.0",
        description: "Keeps the rows you choose at the top of the first list. Press cmd+k on a row, such as an app, a file, a command, a list or a settings pane, and pick Add to Favorites. Move Favorite Up and Move Favorite Down change their order.",
        categories: ["The Launcher"],
        configuration: {
            commands: {
                category: "Search", type: "array", default: [], description: "Your favorites, from top to bottom.",
                items: { type: ["string", "object"], format: "command", additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string" }, icon: { type: "object" }, args: { type: "object" } } },
            },
        },
        commands: [
            { id: "favorites.add", title: "Add to Favorites", category: "Favorites", icon: { symbol: "star" }, palette: false, args: { row: { when: "canBeFavorite" } }, run: add },
            { id: "favorites.moveUp", title: "Move Favorite Up", category: "Favorites", icon: { symbol: "arrow.up" }, palette: false, after: "back", args: { row: { when: "isFavorite" } }, run: ({ row }) => move(row, -1) },
            { id: "favorites.moveDown", title: "Move Favorite Down", category: "Favorites", icon: { symbol: "arrow.down" }, palette: false, after: "back", args: { row: { when: "isFavorite" } }, run: ({ row }) => move(row, 1) },
            {
                id: "favorites.remove", title: "Remove from Favorites", category: "Favorites", icon: { symbol: "star.fill" }, palette: false, args: { row: { when: "isFavorite" } },
                run: ({ row }) => write(entries().filter((each) => idOf(each) !== idOf(entryOf(row))).map((each) => Object.keys(each).length === 1 ? each.command : each)),
            },
        ],
        context: {
            isFavorite: { item: true, get: (ctx, item) => isKept(item) },
            canBeFavorite: { item: true, get: (ctx, item) => entryOf(item) !== null && !isKept(item) },
        },
        sources: { favorites: { mode: "list", pickers: ["root"], rows: () => entries().flatMap((entry) => shown(entry) ?? []) } },
        // Another reason to load the settings again: the order is not lost.
        dispose() { if (moved) write(moved) },
    }
}
