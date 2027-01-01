// The panel helper: turns a description of state that is shown and changed into pickers,
// their rows and the commands behind them. It produces ordinary declarations. The kernel builds
// the field `panel` of a plugin with it, and a plugin can call it to change what comes out.

"use strict"

/**
 * @typedef {object} PanelItem
 * @property {string} type "status", "toggle", "choice", "stepper", "action", "sub", "each", "group" or "from"
 * @property {string} [id] The command is `<plugin>.<id>`
 * @property {any} [label] The row's text; in an `each`, a function of the entry
 * @property {(entry?: any) => boolean} [when] The rows are shown only while this holds
 * @property {(entry?: any) => any} [get] The value now. It answers at once: the plugin holds the state
 * @property {(value: any, entry?: any) => any} [set] Changes the value; may return a promise
 * @property {(entry?: any) => any} [options] The values of a choice, or rows with `label` and
 *   `value`; may return a promise
 * @property {(value: any) => string} [format] The text shown for a value
 * @property {(entry?: any) => any} [value] The text beside an action, a sub-panel or an entry
 * @property {(entry?: any) => any} [run] What an action does, or the pick of an entry
 * @property {(entry: any) => { command: string, args?: object } | undefined} [command] In an `each`: another
 *   command that the pick of this entry runs, in place of `run`
 * @property {() => any[]} [entries] The entries of an `each`, read at each draw
 * @property {(entry: any) => string} [key] What tells one entry from another; its `id`, or itself
 * @property {any} [icon] The rows' icon; for a stepper a list of two, to raise and to lower; in an
 *   `each`, a function of the entry too
 * @property {any} [mnemonic] The key that picks the row in a key panel, given as `icon` is
 * @property {number | (() => number)} [step]
 * @property {number} [min]
 * @property {number} [max]
 * @property {(entry?: any) => string} [confirm] The question before the item does its work
 * @property {{ title: string, placeholder?: string, empty?: string, current?: string, before?: (entry: any, id: string) => any }} [palette]
 *   In an `each` with `items`: every item is a command in the palette too, which asks for the entry.
 *   `title` is what an entry is, `current` a context key with the key of the one to take, and
 *   `before` runs first: false stops the command
 * @property {string} [source] In a `from`: the source whose rows stand here
 * @property {PanelItem[]} [items] The items of a group, of a sub-panel, or of each entry's own panel
 */

/** A line that shows a value and does nothing when picked. */
const status = (item) => ({ ...item, type: "status" })
/** A value that is on or off; picking the row changes it. */
const toggle = (item) => ({ ...item, type: "toggle" })
/** One value of several; picking the row asks which. */
const choice = (item) => ({ ...item, type: "choice" })
/** A number with a row that raises it and a row that lowers it by `step`, within `min` and `max`. */
const stepper = (item) => ({ ...item, type: "stepper" })
/** A row that does something when picked. */
const action = (item) => ({ ...item, type: "action" })
/** A row that opens a panel of its own, with that panel's state beside it. */
const sub = (item) => ({ ...item, type: "sub" })
/**
 * One row for each entry of a list that changes. With `run`, picking the row runs it with the
 * entry; with `items`, it opens a panel for the entry, whose items get the entry as last argument.
 */
const each = (item) => ({ ...item, type: "each" })
/** Items under one name, which each of their rows carries. */
const group = (label, items) => ({ type: "group", label, items })

/** The rows of another source, such as another plugin's panel `<name>.panel`, with their own commands and live values. */
const from = (source) => ({ type: "from", source })

const isThenable = (value) => value !== null && typeof value === "object" && typeof value.then === "function"

// What each type of item cannot do without.
const NEEDS = {
    status: ["label", "get"], toggle: ["id", "label", "get", "set"], choice: ["id", "label", "get", "set", "options"], stepper: ["id", "label", "get", "set"],
    action: ["id", "label", "run"], sub: ["id", "label", "items"], each: ["id", "label", "entries"], group: ["label", "items"], from: ["source"],
}

function check(item) {
    const needs = Object.hasOwn(NEEDS, item?.type) ? NEEDS[item.type] : null
    if (!needs) throw new Error(`panel: there is no item type "${item?.type}"`)
    const missing = needs.filter((field) => item[field] === undefined)
    const name = typeof item.id === "string" ? item.id : typeof item.label === "string" ? item.label : ""
    if (missing.length) throw new Error(`panel: the ${item.type} "${name}" needs ${missing.join(", ")}`)
}

/**
 * Builds the declarations of a panel.
 * @param {any} cl The plugin's `cl`
 * @param {{ name: string, title: string, description?: string, prefix?: string, placeholder?: string, root?: boolean,
 *   value?: () => string, icon?: any, presenter?: string, refresh?: () => any, every?: number, items: PanelItem[] }} spec
 *   `name` is the plugin's name and the picker's. `root` adds a row to the root picker that opens
 *   the panel, with `value` beside it. `refresh` reads the state from outside: it runs when the
 *   panel opens, at most once a second, and again every `every` seconds while the panel is shown.
 * @returns {{ commands: any[], sources: Record<string, object>, pickers: object[], changed: () => void }}
 *   `changed` redraws an open panel after the state changed from outside
 */
function panel(cl, spec) {
    const commands = []
    /** @type {Record<string, object>} */
    const sources = {}
    const pickers = []
    const changed = () => { for (const name of Object.keys(sources)) cl.invalidate(name) }
    const shown = (item, value) => item.format ? item.format(value) : String(value)

    const keyOf = (scope, entry) => String(scope.key ? scope.key(entry) : typeof entry === "object" && entry !== null ? entry.id : entry)
    const find = (scope, key) => scope.entries().find((entry) => keyOf(scope, entry) === key)

    // What a command in the palette asks for.
    const entryArgument = (scope) => ({
        title: scope.palette.title, placeholder: scope.palette.placeholder, empty: scope.palette.empty,
        ...(scope.palette.current ? { current: scope.palette.current, preferCurrent: true } : {}),
        options: () => scope.entries().map((entry) => ({ label: scope.label(entry), value: keyOf(scope, entry), key: keyOf(scope, entry), description: scope.value?.(entry) })),
    })

    // The icon and the key an item gives its rows, left out when it gives none.
    function look(item, entry, place, fields = ["icon", "mnemonic"]) {
        const given = {}
        for (const field of fields) {
            const one = typeof item[field] === "function" ? item[field](entry) : item[field]
            const value = Array.isArray(one) ? one[place] : one
            if (value !== undefined) given[field] = value
        }
        return given
    }

    let refreshing = false
    let refreshed = -Infinity
    let waiting = false
    // The panel never waits for the state: it draws what it has and draws again when more is known.
    function refresh() {
        if (!spec.refresh || refreshing || cl.host.now() - refreshed < 1000) return
        refreshing = true
        Promise.resolve().then(spec.refresh).catch((error) => cl.log("error", `panel ${spec.name}: ${error.message}`)).then(() => {
            refreshing = false
            refreshed = cl.host.now()
            changed()
            if (!spec.every || waiting || !cl.host.after) return
            waiting = true
            cl.host.after(spec.every, () => { waiting = false; changed() })
        })
    }

    // A command that changes the state keeps the panel open, on the new values at once and
    // again when a slow change has landed.
    function command(item, scope, run, { id = item.id, title = item.label, args = {}, place = 0 } = {}) {
        const full = `${spec.name}.${id}`
        const palette = scope?.palette
        commands.push({
            id: full, title, category: spec.title, palette: Boolean(palette), after: "stay",
            // An icon that depends on the entry is only the row's.
            ...(palette && typeof item.icon !== "function" ? look(item, undefined, place, ["icon"]) : {}),
            args: palette ? { entry: entryArgument(scope), ...args } : args,
            ...(item.confirm ? { confirm: (values) => item.confirm(scope ? find(scope, values.entry) : undefined) } : {}),
            run: async (values) => {
                const entry = scope ? find(scope, values.entry) : undefined
                if (scope && entry === undefined) { if (palette) cl.alert(`That ${palette.title.toLowerCase()} is not there`); return }
                if (palette?.before && await palette.before(entry, id) === false) return
                let result
                try { result = run(values, entry) } finally { changed() }
                if (isThenable(result)) try { await result } finally { changed() }
            },
        })
        return full
    }

    function picker(name, title, items, scope, more) {
        // The items before and after rows of another source are a source each, so that all keep their order.
        const names = []
        let builders = null
        for (const item of items) {
            if (item?.type === "from") { check(item); names.push(item.source); builders = null; continue }
            if (!builders) {
                const own = builders = []
                const source = names.some((each) => each in sources) ? `${name}.panel${names.length + 1}` : `${name}.panel`
                names.push(source)
                sources[source] = {
                    mode: "list", pickers: [name],
                    rows: (query, ctx, signal, given) => {
                        refresh()
                        const entry = scope ? find(scope, given?.item?.args?.entry) : undefined
                        return scope && entry === undefined ? [] : own.flatMap((rows) => rows(entry))
                    },
                }
            }
            builders.push(build(item, null, scope, names.at(-1)))
        }
        pickers.push({ name, title, ...(name === spec.name && spec.description ? { description: spec.description } : {}), placeholder: title, order: "given", ...(items.some((item) => item.type === "from") ? { sources: names } : {}), ...(spec.presenter ? { presenter: spec.presenter } : {}), ...more })
    }

    // Returns what makes an item's rows, for the entry the panel is about when there is one.
    function build(item, groupLabel, scope, source) {
        check(item)
        const guarded = (rows) => (entry) => item.when && !item.when(entry) ? [] : rows(entry)
        const row = (rowScope, entry, more) => {
            const value = more.value === undefined || more.value === null ? "" : String(more.value)
            const key = rowScope ? `${more.key}:${keyOf(rowScope, entry)}` : more.key
            return {
                key: `${source}:${key}`, label: more.label ?? item.label,
                description: groupLabel ? (value ? `${groupLabel} · ${value}` : groupLabel) : value,
                args: rowScope ? { entry: keyOf(rowScope, entry) } : undefined, ...look(item, entry, more.place), ...more.row,
            }
        }
        if (item.type === "group") {
            const label = groupLabel ? `${groupLabel} · ${item.label}` : item.label
            const builders = item.items.map((each) => build(each, label, scope, source))
            return guarded((entry) => builders.flatMap((rows) => rows(entry)))
        }
        if (item.type === "status") {
            return guarded((entry) => [row(scope, entry, { key: item.id ?? item.label, value: shown(item, item.get(entry)), row: { enabled: false } })])
        }
        if (item.type === "toggle") {
            const id = command(item, scope, (values, entry) => item.set(!item.get(entry), entry))
            const text = (value) => item.format ? item.format(value) : value ? "On" : "Off"
            return guarded((entry) => [row(scope, entry, { key: item.id, value: text(item.get(entry)), row: { command: id } })])
        }
        if (item.type === "choice") {
            const asRows = (options) => options.map((option) => typeof option === "object" && option !== null ? option : { label: shown(item, option), value: option })
            const options = (values) => {
                const found = item.options(scope ? find(scope, values.entry) : undefined)
                return isThenable(found) ? found.then(asRows) : asRows(found)
            }
            const id = command(item, scope, ({ value }, entry) => item.set(value, entry), { args: { value: { options, placeholder: item.label } } })
            return guarded((entry) => [row(scope, entry, { key: item.id, value: shown(item, item.get(entry)), row: { command: id } })])
        }
        if (item.type === "stepper") {
            const clamp = (value) => Math.min(item.max ?? Infinity, Math.max(item.min ?? -Infinity, value))
            const step = () => (typeof item.step === "function" ? item.step() : item.step) ?? 1
            const by = (direction, word, place) => {
                const id = command(item, scope, (values, entry) => item.set(clamp(item.get(entry) + (direction === "increase" ? step() : -step())), entry),
                    { id: `${item.id}.${direction}`, title: `${item.label}: ${word}`, place })
                return (entry) => row(scope, entry, { key: `${item.id}.${direction}`, label: `${item.label}: ${word}`, value: shown(item, item.get(entry)), row: { command: id, repeat: true }, place })
            }
            const up = by("increase", "Increase", 0)
            const down = by("decrease", "Decrease", 1)
            return guarded((entry) => [up(entry), down(entry)])
        }
        if (item.type === "action") {
            const id = command(item, scope, (values, entry) => item.run(entry))
            return guarded((entry) => [row(scope, entry, { key: item.id, value: item.value?.(entry), row: { command: id } })])
        }
        if (item.type === "sub") {
            const name = `${spec.name}.${item.id}`
            picker(name, item.label, item.items, scope, { palette: false })
            return guarded((entry) => [row(scope, entry, { key: item.id, value: item.value?.(entry), row: { picker: name } })])
        }
        if (item.type === "each") {
            if (scope) throw new Error(`panel: "${item.id}" is an each inside an each`)
            const name = `${spec.name}.${item.id}`
            if (item.items) picker(name, spec.title, item.items, item, { palette: false })
            const id = item.items ? null : command(item, item, (values, entry) => item.run(entry), { title: spec.title })
            return guarded(() => item.entries().map((entry) => row(item, entry, {
                key: item.id, label: item.label(entry), value: item.value?.(entry), row: item.command?.(entry) ?? (id ? { command: id } : { picker: name }),
            })))
        }
        throw new Error(`panel: there is no item type "${item.type}"`)
    }

    if (!Array.isArray(spec.items)) throw new Error("panel: it has no items")
    picker(spec.name, spec.title, spec.items, null, { prefix: spec.prefix, placeholder: spec.placeholder ?? spec.title })
    if (spec.root) {
        sources[`${spec.name}.panelEntry`] = {
            mode: "list", pickers: ["root"],
            // The key of the picker's row in the help, so that the entry picker shows one of the two.
            rows: () => [{ key: `picker:${spec.name}`, label: spec.title, description: spec.value?.() ?? "Panel", picker: spec.name, ...(spec.icon ? { icon: spec.icon } : {}) }],
        }
    }
    return { commands, sources, pickers, changed }
}

module.exports = Object.assign(panel, { status, toggle, choice, stepper, action, sub, each, group, from })
