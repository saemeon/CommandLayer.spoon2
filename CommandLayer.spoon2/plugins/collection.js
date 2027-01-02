/**
 * `Add to Collection` is under `cmd+k` on any file or folder, and the list stays open for the next one. In Finder it takes what is selected. **Collection** shows what you collected, from as many folders as you like.
 *
 * ```launcher
 * # One command runs on files from three folders
 * type collection
 * press return
 * press return
 * ```
 *
 * - Pick `All 3 Items` and then a command, such as Copy, Compress, Move to…, Send by Email or Make Smaller. It runs on all of them, as on a selection of several files in Finder. A command that is for one file, such as Open in Terminal, takes the first. Compress takes files of one folder only.
 * - `Remove from Collection` takes one out, and `Clear Collection` all. The files stay where they are.
 * - A file that was moved or deleted leaves the collection. So after Move to… it is empty.
 * - The collection is in memory only. It stays when your settings change, and is gone when Hammerspoon reloads.
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.1.1 (2027-01-02): Says "command" where it said "action".
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: item key `inCollection`.
 * - `collection.add` and `collection.remove` with `{ target }` (an item or a path), `collection.show`, `collection.clear`; the first row of its list is a `file` or `folder` item with every path in `paths`, as `finderSelection` has for several.
 */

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
            label: `All ${own.length} Items`, description: "Pick a command for all of them", icon: { symbol: "square.stack.3d.up" },
        }
        return [...(own.length > 1 ? [all] : []), ...each, { kind: "command", id: "collection.clear", key: "collection:clear", label: "Clear Collection", description: "The files stay where they are", icon: { symbol: "xmark.circle" }, command: "collection.clear" }]
    }

    return {
        name: "collection", displayName: "Collection", version: "0.1.2",
        description: "Collects files and folders from different places, and runs one command on all of them, such as Compress, Move to… or Send by Email. The files stay where they are. The collection is empty again when Hammerspoon reloads.",
        categories: ["Files and Folders"],
        commands: [
            {
                // Back to the list, to take the next one.
                id: "collection.add", title: "Add to Collection", category: "Collection", keywords: ["collect", "gather", "basket"], icon: { symbol: "plus.circle" }, after: "back",
                args: { target: { kind: ["file", "folder"], canPickMany: true, when: "!inCollection", pick: "files", current: "finderSelection", preferCurrent: true, placeholder: "Which file" } }, run: add,
            },
            {
                id: "collection.remove", title: "Remove from Collection", category: "Collection", icon: { symbol: "minus.circle" }, palette: false, after: "back",
                args: { target: { kind: ["file", "folder"], canPickMany: true, when: "inCollection" } },
                run: ({ target }) => { const own = ownPaths(target); change(paths().filter((path) => !own.includes(path))) },
            },
            {
                id: "collection.show", title: "Show Collection", category: "Collection", keywords: ["collected", "act on all"], icon: { symbol: "square.stack.3d.up" },
                run: () => cl.executeCommand("quickOpen", { picker: "collection" }),
            },
            { id: "collection.clear", title: "Clear Collection", category: "Collection", icon: { symbol: "xmark.circle" }, run: () => { change([]); cl.alert("The collection is empty") } },
        ],
        sources: { collection: { mode: "list", pickers: ["collection"], rows } },
        pickers: [{ name: "collection", description: "The files you collected, and an entry to run one command on all of them.", title: "Collection", placeholder: "What you collected", empty: "Nothing collected. Press cmd+k on a file and pick Add to Collection", order: "given" }],
        context: { inCollection: { item: true, get: (ctx, item) => isIn(item) } },
    }
}
