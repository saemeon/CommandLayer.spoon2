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

module.exports = { whatRuns }
