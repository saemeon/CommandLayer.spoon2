// Collects files from different places, so that one action runs on all of them.

"use strict"

const { pathsOf } = require("../lib/paths.js")

const withoutSlash = (path) => path.length > 1 ? path.replace(/\/$/, "") : path
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)

/**
 * In memory only: a collection is for now, and a path says what someone works on. By the host, as the plugin is
 * made anew when a setting changes.
 * @type {WeakMap<object, string[]>}
 */
const kept = new WeakMap()

module.exports = (cl) => {
    let collected = kept.get(cl.host) ?? []

    // One that was moved or deleted since is gone from the collection too.
    const keep = (next) => { kept.set(cl.host, collected = next); return collected }
    const paths = () => keep(collected.filter((path) => cl.host.fs.exists(path)))
    const ownPaths = (items) => pathsOf(items).map((path) => withoutSlash(cl.host.expand(path)))
    const isIn = (item) => { const own = ownPaths(item); return own.length > 0 && own.every((path) => collected.includes(path)) }
    const short = (path) => path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path
    const count = (number) => `${number} ${number === 1 ? "item" : "items"}`

    function change(next) {
        keep(next)
        cl.invalidate("collection")
    }

    function add({ target }) {
        change([...new Set([...paths(), ...ownPaths(target)])])
        cl.alert(`The collection has ${count(paths().length)}`)
    }

    function rows() {
        const own = paths()
        if (!own.length) return []
        const each = own.map((path) => ({
            kind: cl.host.fs.isDirectory(path) ? "folder" : "file", id: path, path, label: nameOf(path), description: short(path), icon: { file: path }, command: "files.open",
        }))
        // The same item as a selection of several in Finder, so every action on files takes it. Without
        // a command, picking it opens its actions. A file comes first, for an action that takes no folders.
        const first = each.find(({ kind }) => kind === "file") ?? each[0]
        const all = {
            kind: first.kind, id: "collection:all", key: "collection:all", path: first.path, paths: [first.path, ...own.filter((path) => path !== first.path)],
            label: `All ${own.length} Items`, description: "Pick an action for all of them", icon: { symbol: "square.stack.3d.up" },
        }
        return [...(own.length > 1 ? [all] : []), ...each, { kind: "command", id: "collection.clear", key: "collection:clear", label: "Clear Collection", description: "The files stay where they are", icon: { symbol: "xmark.circle" }, command: "collection.clear" }]
    }

    return {
        name: "collection", displayName: "Collection",
        description: "Collects files and folders from different places, and runs one action on all of them, such as Compress, Move to… or Send by Email. The files stay where they are. The collection is empty again when Hammerspoon reloads.",
        categories: ["Files and Folders"],
        commands: [
            {
                // Back to the list, to take the next one.
                id: "collection.add", title: "Add to Collection", category: "Collection", keywords: ["collect", "gather", "basket"], icon: { symbol: "plus.circle" }, after: "back",
                args: { target: { kind: ["file", "folder", "project"], canPickMany: true, when: "!inCollection", pick: "files", current: "finderSelection", preferCurrent: true, placeholder: "Which file" } }, run: add,
            },
            {
                id: "collection.remove", title: "Remove from Collection", category: "Collection", icon: { symbol: "minus.circle" }, palette: false, after: "back",
                args: { target: { kind: ["file", "folder", "project"], canPickMany: true, when: "inCollection" } },
                run: ({ target }) => { const own = ownPaths(target); change(paths().filter((path) => !own.includes(path))) },
            },
            {
                id: "collection.show", title: "Show Collection", category: "Collection", keywords: ["collected", "act on all"], icon: { symbol: "square.stack.3d.up" },
                run: () => cl.executeCommand("quickOpen", { picker: "collection" }),
            },
            { id: "collection.clear", title: "Clear Collection", category: "Collection", icon: { symbol: "xmark.circle" }, run: () => { change([]); cl.alert("The collection is empty") } },
        ],
        sources: { collection: { mode: "list", pickers: ["collection"], rows } },
        pickers: [{ name: "collection", description: "The files you collected, and an entry to run one action on all of them.", title: "Collection", placeholder: "What you collected", empty: "Nothing collected. Press cmd+k on a file and pick Add to Collection", order: "given" }],
        context: { inCollection: { item: true, get: (ctx, item) => isIn(item) } },
    }
}
