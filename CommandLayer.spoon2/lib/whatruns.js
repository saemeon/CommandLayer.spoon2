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
    if (item.kind === "picker" || item.picker) return { name: item.picker ?? item.id }
    if (item.command === "quickOpen") return item.args?.picker ? { name: item.args.picker } : cl.getPickers().filter((picker) => picker.prefix && picker.prefix === item.args?.query).map((picker) => ({ name: picker.name }))[0] ?? null
    if (item.kind === "command") return { command: item.id, ...(item.args && !String(item.key ?? "").startsWith("action:") && !item.textCommand ? { args: item.args } : {}) }
    const command = cl.getCommands().find((each) => each.id === item.command)
    if (!command) return null
    if (item.args) return { command: item.command, args: JSON.parse(JSON.stringify(item.args)) }
    const [argument] = Object.keys(command.args ?? {})
    if (!argument || !item.path) return null
    return { command: item.command, args: { [argument]: { kind: item.kind, id: item.id, label: item.label, path: item.path } } }
}

module.exports = { whatRuns }
