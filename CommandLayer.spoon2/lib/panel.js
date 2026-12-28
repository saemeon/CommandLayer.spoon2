// The panel helper: turns a description of state that is shown and changed into a picker,
// its rows and the commands behind them. It produces ordinary declarations, which a plugin
// spreads into its own; the kernel knows nothing of it.

"use strict"

/**
 * @typedef {object} PanelItem
 * @property {string} type "status", "toggle", "choice", "stepper" or "group"
 * @property {string} [id] The command is `<plugin>.<id>`
 * @property {string} label
 * @property {() => any} [get] The value now. It answers at once: the plugin holds the state
 * @property {(value: any) => any} [set] Changes the value; may return a promise
 * @property {() => any[]} [options] The values of a choice, or rows with `label` and `value`
 * @property {(value: any) => string} [format] The text shown for a value
 * @property {number} [step]
 * @property {number} [min]
 * @property {number} [max]
 * @property {PanelItem[]} [items] The items of a group
 */

/** A line that shows a value and does nothing when picked. */
const status = (item) => ({ ...item, type: "status" })
/** A value that is on or off; picking the row changes it. */
const toggle = (item) => ({ ...item, type: "toggle" })
/** One value of several; picking the row asks which. */
const choice = (item) => ({ ...item, type: "choice" })
/** A number with a row that raises it and a row that lowers it by `step`, within `min` and `max`. */
const stepper = (item) => ({ ...item, type: "stepper" })
/** Items under one name, which each of their rows carries. */
const group = (label, items) => ({ type: "group", label, items })

/**
 * Builds the declarations of a panel.
 * @param {any} cl The plugin's `cl`
 * @param {{ name: string, title: string, prefix?: string, placeholder?: string, root?: boolean, items: PanelItem[] }} spec
 *   `name` is the plugin's name and the picker's; `root` adds a row to the root picker that opens the panel
 * @returns {{ commands: object[], sources: Record<string, object>, pickers: object[], changed: () => void }}
 *   `changed` redraws an open panel after the state changed from outside
 */
function panel(cl, spec) {
    const source = `${spec.name}.panel`
    const commands = []
    /** @type {(() => object)[]} */
    const rows = []
    const changed = () => cl.invalidate(source)
    const shown = (item, value) => item.format ? item.format(value) : String(value)

    // A command that changes the state keeps the panel open on the new values.
    const command = (id, title, run, args) => {
        commands.push({ id: `${spec.name}.${id}`, title, category: spec.title, palette: false, after: "stay", args, run: async (values) => { await run(values); changed() } })
        return `${spec.name}.${id}`
    }
    const row = (item, groupLabel, more) => () => {
        const value = more.value()
        return { key: `${source}:${more.key ?? item.id}`, label: more.label ?? item.label, description: groupLabel ? `${groupLabel} · ${value}` : value, ...more.row }
    }

    function add(item, groupLabel) {
        if (item.type === "group") {
            for (const each of item.items) add(each, groupLabel ? `${groupLabel} · ${item.label}` : item.label)
        } else if (item.type === "status") {
            rows.push(row(item, groupLabel, { key: item.id ?? item.label, value: () => shown(item, item.get()), row: { enabled: false } }))
        } else if (item.type === "toggle") {
            const id = command(item.id, item.label, () => item.set(!item.get()))
            rows.push(row(item, groupLabel, { value: () => item.format ? item.format(item.get()) : item.get() ? "On" : "Off", row: { command: id } }))
        } else if (item.type === "choice") {
            const options = () => item.options().map((option) => typeof option === "object" && option !== null ? option : { label: shown(item, option), value: option })
            const id = command(item.id, item.label, ({ value }) => item.set(value), { value: { options, placeholder: item.label } })
            rows.push(row(item, groupLabel, { value: () => shown(item, item.get()), row: { command: id } }))
        } else if (item.type === "stepper") {
            const clamp = (value) => Math.min(item.max ?? Infinity, Math.max(item.min ?? -Infinity, value))
            const step = item.step ?? 1
            const by = (direction, word) => {
                const id = command(`${item.id}.${direction}`, `${item.label}: ${word}`, () => item.set(clamp(item.get() + (direction === "increase" ? step : -step))))
                rows.push(row(item, groupLabel, { key: `${item.id}.${direction}`, label: `${item.label}: ${word}`, value: () => shown(item, item.get()), row: { command: id } }))
            }
            by("increase", "Increase")
            by("decrease", "Decrease")
        } else {
            throw new Error(`panel ${spec.name}: there is no item type "${item.type}"`)
        }
    }
    for (const item of spec.items) add(item, null)

    const sources = { [source]: { mode: "list", pickers: [spec.name], rows: () => rows.map((build) => build()) } }
    if (spec.root) {
        sources[`${spec.name}.panelEntry`] = {
            mode: "list", pickers: ["root"],
            rows: () => [{ key: `${source}:entry`, label: spec.title, description: "Panel", picker: spec.name }],
        }
    }
    const pickers = [{ name: spec.name, title: spec.title, prefix: spec.prefix, placeholder: spec.placeholder ?? spec.title }]
    return { commands, sources, pickers, changed }
}

module.exports = Object.assign(panel, { status, toggle, choice, stepper, group })
