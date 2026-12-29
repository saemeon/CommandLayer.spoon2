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

    function rowOf({ command: id, args, title }) {
        if (id === "quickOpen") {
            const picker = cl.getPickers().find((each) => each.name === args?.picker)
            return picker ? [{ kind: "picker", id: picker.name, label: title ?? picker.title ?? picker.name, icon: { symbol: "magnifyingglass" }, command: id, args }] : []
        }
        const command = cl.getCommands().find((each) => each.id === id)
        if (!command) return []
        // An app or a file is the same row as in its own list, with the same actions.
        const item = Object.values(args ?? {}).find((value) => typeof value?.path === "string" && value.kind)
        if (item) return [{ ...item, label: title ?? item.label, icon: { file: item.path }, command: id, args }]
        const name = (command.title ?? id).replace("${query}", "…")
        return [{ kind: "command", id, ...(args ? { key: `favorite:${idOf({ command: id, args })}` } : {}), label: title ?? (command.category ? `${command.category}: ${name}` : name), icon: command.icon, when: command.when, command: id, args }]
    }

    const write = (value) => cl.executeCommand("settingswindow.set", { key: "favorites.commands", value: value.length ? value : null })

    async function add({ row }) {
        const entry = entryOf(row)
        const command = cl.getCommands().find((each) => each.id === entry.command)
        // The name is kept where the command alone does not say what it is for.
        const own = entry.args && !Object.values(entry.args).some((value) => value?.path) && entry.command !== "quickOpen" && row.label !== command?.title
        await write([...entries(), entry.args ? { ...entry, ...(own ? { title: row.label } : {}) } : entry.command])
        cl.alert(`Added to Favorites: ${row.label}`)
    }

    return {
        name: "favorites", displayName: "Favorites",
        description: "Keeps the rows you choose at the top of the first list. Press cmd+k on an app, a file, a command or a list, and pick Add to Favorites.",
        configuration: {
            commands: {
                type: "array", default: [], description: "Your favorites, from top to bottom.",
                items: { type: ["string", "object"], format: "command", additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string" }, args: { type: "object" } } },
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
