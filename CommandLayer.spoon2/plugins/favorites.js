// Rows the person keeps at the top of the first list.

"use strict"

const { whatRuns, rowFor } = require("../lib/whatruns.js")

module.exports = (cl) => {
    // As it is kept: a list is opened by its name.
    function entryOf(row) {
        const what = /** @type {any} */ (whatRuns(cl, row))
        if (!what) return null
        return what.name ? { command: "quickOpen", args: { picker: what.name } } : what
    }
    const idOf = ({ command, args }) => JSON.stringify([command, args ?? null])
    const entries = () => cl.setting("commands").map((entry) => typeof entry === "string" ? { command: entry } : entry)
    const isKept = (row) => { const entry = entryOf(row); return entry !== null && entries().some((each) => idOf(each) === idOf(entry)) }

    const write = (value) => cl.executeCommand("settingswindow.set", { key: "favorites.commands", value: value.length ? value : null })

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
        name: "favorites", displayName: "Favorites",
        description: "Keeps the rows you choose at the top of the first list. Press cmd+k on a row, such as an app, a file, a command, a list or a settings pane, and pick Add to Favorites.",
        configuration: {
            commands: {
                category: "Search", type: "array", default: [], description: "Your favorites, from top to bottom.",
                items: { type: ["string", "object"], format: "command", additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string" }, icon: { type: "object" }, args: { type: "object" } } },
            },
        },
        commands: [
            { id: "favorites.add", title: "Add to Favorites", category: "Favorites", icon: { symbol: "star" }, palette: false, args: { row: { when: "canBeFavorite" } }, run: add },
            {
                id: "favorites.remove", title: "Remove from Favorites", category: "Favorites", icon: { symbol: "star.fill" }, palette: false, args: { row: { when: "isFavorite" } },
                run: ({ row }) => write(entries().filter((each) => idOf(each) !== idOf(entryOf(row))).map((each) => Object.keys(each).length === 1 ? each.command : each)),
            },
        ],
        context: {
            isFavorite: { item: true, get: (ctx, item) => isKept(item) },
            canBeFavorite: { item: true, get: (ctx, item) => entryOf(item) !== null && !isKept(item) },
        },
        sources: { favorites: { mode: "list", pickers: ["root"], rows: () => entries().flatMap((entry) => rowFor(cl, entry, `favorite:${idOf(entry)}`) ?? []) } },
    }
}
