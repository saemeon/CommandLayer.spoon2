// Rows the person keeps at the top of the first list.

"use strict"

const { whatRuns } = require("../lib/whatruns.js")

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

    // A list or a group of keys opens as from its own row, so that escape leads back.
    function opensOf(args, title, icon) {
        if (args?.keys) return [{ key: `keys:${args.keys}`, label: title ?? args.keys, icon: icon ?? { symbol: "ellipsis" }, keys: args.keys }]
        const picker = cl.getPickers().find((each) => args?.picker ? each.name === args.picker : each.prefix && each.prefix === args?.query)
        if (!picker) return []
        const how = picker.prefix && !picker.presenter ? { command: "quickOpen", args: { query: picker.prefix } } : { picker: picker.name }
        return [{ kind: "picker", id: picker.name, label: title ?? picker.title ?? picker.name, icon: icon ?? { symbol: "magnifyingglass" }, ...how }]
    }

    function rowOf({ command: id, args, title, icon }) {
        if (id === "quickOpen") return opensOf(args, title, icon)
        const command = cl.getCommands().find((each) => each.id === id)
        if (!command) return []
        // An app or a settings pane is the same row as in its own list, with the same actions.
        const item = Object.values(args ?? {}).find((value) => value?.kind && value.id !== undefined)
        if (item) return [{ ...item, label: title ?? item.label, icon: icon ?? (item.path ? { file: item.path } : command.icon), command: id, args }]
        const name = (command.title ?? id).replace("${query}", "…")
        return [{ kind: "command", id, ...(args ? { key: `favorite:${idOf({ command: id, args })}` } : {}), label: title ?? (command.category ? `${command.category}: ${name}` : name), icon: icon ?? command.icon, when: command.when, command: id, args }]
    }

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
        sources: { favorites: { mode: "list", pickers: ["root"], rows: () => entries().flatMap(rowOf) } },
    }
}
