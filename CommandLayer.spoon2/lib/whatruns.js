// What a row runs, written so that it can be kept in a file.

"use strict"

/**
 * What a key or a favorite for a row runs. A row with a path is given to its command as the item that it is.
 * @param {any} cl
 * @param {any} item
 * @returns {{ name: string } | { command: string, args?: any } | null} `{ name }` for a list; null for
 *   a row that is not there tomorrow, such as a window
 */
function whatRuns(cl, item) {
    // A row that leaves nothing behind is not written into a file either.
    if (item.command === "quickOpen.acceptWithoutHistory") return null
    if (item.keys) return { command: "quickOpen", args: { keys: item.keys } }
    if (item.kind === "picker" || item.picker) {
        const name = item.picker ?? item.id
        // A submenu of one entry, such as one device, has the entry in its row only.
        if (cl.getPickers().some((picker) => picker.name === name)) return item.picker && item.args ? null : { name }
        // The list of prefixes has the commands with a prefix too.
        return cl.getCommands().some((each) => each.id === name) ? { command: name } : null
    }
    if (item.command === "quickOpen") return item.args?.picker ? { name: item.args.picker } : cl.getPickers().filter((picker) => picker.prefix && picker.prefix === item.args?.query).map((picker) => ({ name: picker.name }))[0] ?? null
    if (item.kind === "command") return { command: item.id, ...(item.args && !String(item.key ?? "").startsWith("action:") && !item.textCommand ? { args: item.args } : {}) }
    const command = cl.getCommands().find((each) => each.id === item.command)
    if (!command) return null
    if (item.args) return { command: item.command, args: JSON.parse(JSON.stringify(item.args)) }
    const [argument] = Object.keys(command.args ?? {})
    // A path is the same thing tomorrow. Other things say it themselves, with their item in `args`.
    if (!argument || typeof item.path !== "string") return null
    return { command: item.command, args: { [argument]: { kind: item.kind, id: item.id, label: item.label, path: item.path } } }
}

// A list or a group of keys opens as from its own row, so that escape leads back.
function opensOf(cl, args, title, icon) {
    if (args?.keys) return { key: `keys:${args.keys}`, label: title ?? args.keys, icon: icon ?? { symbol: "ellipsis" }, keys: args.keys }
    const picker = cl.getPickers().find((each) => args?.picker ? each.name === args.picker : each.prefix && each.prefix === args?.query)
    if (!picker) return null
    const how = picker.prefix && !picker.presenter ? { command: "quickOpen", args: { query: picker.prefix } } : { picker: picker.name }
    return { kind: "picker", id: picker.name, label: title ?? picker.title ?? picker.name, icon: icon ?? { symbol: "magnifyingglass" }, ...how }
}

/**
 * The row for what is kept in a file: the other way round.
 * @param {any} cl
 * @param {{ command: string, args?: any, title?: string, icon?: any }} entry
 * @param {string} key The row's key when it is a command with arguments
 * @returns {any} Null when there is no such command or list
 */
function rowFor(cl, { command: id, args, title, icon }, key) {
    if (id === "quickOpen") return opensOf(cl, args, title, icon)
    const command = cl.getCommands().find((each) => each.id === id)
    if (!command) return null
    // An app or a settings pane is the same row as in its own list, with the same actions.
    const item = Object.values(args ?? {}).find((value) => value?.kind && value.id !== undefined)
    if (item) return { ...item, label: title ?? item.label, icon: icon ?? (typeof item.path === "string" ? { file: item.path } : command.icon), command: id, args }
    const name = (command.title ?? id).replace("${query}", "…")
    return { kind: "command", id, ...(args ? { key } : {}), label: title ?? (command.category ? `${command.category}: ${name}` : name), icon: icon ?? command.icon, when: command.when, command: id, args }
}

module.exports = { whatRuns, rowFor }
