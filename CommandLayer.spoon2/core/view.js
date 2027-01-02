// What a presenter draws of a level: the picture of each row, the line below the rows, and the
// completion of the typed text. It reads what the kernel gives to `create`, and changes nothing.

"use strict"

const when = require("./when.js")
const kernelSettings = require("./kernelsettings.js")
const { symbols, signs } = require("../lib/chord.js")

/**
 * @typedef {object} PresenterView
 * @property {string} placeholder
 * @property {string} query
 * @property {{ label: string, description?: string, icon?: any, enabled: boolean, kind?: string,
 *   id?: string, section?: string, positions?: number[], keybinding?: string[] }[]} rows What to draw,
 *   all of it and in this order. `positions` are the places in `label` of the letters the query
 *   matched, `keybinding` the signs of its keys for a presenter that `drawsKeys`.
 * @property {number} selected The row to highlight
 * @property {number} [delay] Seconds to wait before it is drawn, for the guide to keys
 * @property {boolean} [selectQuery] The query is from last time: typing replaces it
 * @property {string} [screen] The setting `quickOpen.screen`, when it is not the default
 * @property {Record<string, string | number>} [style] The setting `quickOpen.style` and the presenter's own, when they say something
 * @property {{ extends: any, colors?: Record<string, string> }} theme The theme of the launcher (`core/theme.js`)
 * @property {(index: number) => { text: string, buttons: { id: string, label: string, keys: string[] }[] }} [footer] For a presenter
 *   that `drawsFooter`: what to say below the rows while the row at this place is highlighted
 * @property {(index: number) => string | null} [hint] For a presenter that `drawsHint`: the whole text that the one in the field
 *   can be completed to while the row at this place is highlighted
 * @property {PresenterView} [over] The view this one belongs to, such as that of the row whose actions these are. A presenter
 *   that can leaves it on the screen behind this one, and draws this one small. For any other it is a level like the rest
 */

/**
 * The key a row's history is kept under.
 * @param {import("./kernel.js").Row} row
 * @returns {string}
 */
function rowKey(row) {
    return row.key ?? `${row.kind ?? "row"}:${row.id ?? row.label}`
}

// Picks a row and keeps nothing of it.
const WITHOUT_HISTORY = "quickOpen.acceptWithoutHistory"
const IN_BACKGROUND = "quickOpen.acceptInBackground"
/** The key of the second thing to do with a row, which stands below the rows. */
const SECOND = "cmd+enter"
const SELECTION_MODE = "quickOpen.toggleSelectionMode"

const messageOf = (error) => String(error?.message || error || "no reason was given")

/**
 * @param {object} using
 * @param {(key: string) => any} using.setting
 * @param {Map<string, any>} using.commands
 * @param {Map<string, any>} using.pickers
 * @param {Map<string, (icon: any) => any>} using.iconThemes
 * @param {(id: string) => boolean} using.isOff
 * @param {(level: any) => boolean} using.isSelecting
 * @param {(id: string, test: (key: string) => any, args?: any) => string | undefined} using.firstChord
 * @param {() => string[]} using.rowChords
 * @param {(chord: string, row: any) => any} using.resolveKey
 * @param {(spec: any, row: any) => boolean} using.accepts Whether an argument takes a row
 * @param {(level: any, row?: any) => (key: string) => any} using.testOf What a condition on a row of a level, or on the level, reads its keys through
 * @param {(message: string) => void} using.problem
 */
function create({ setting, commands, pickers, iconThemes, isOff, isSelecting, firstChord, rowChords, resolveKey, accepts, testOf, problem }) {
    // What the chosen icon theme draws for an icon; the icon itself where the theme has nothing.
    // The icon it replaces goes along, for a host that cannot draw the theme's.
    function themed(icon) {
        const name = setting("quickOpen.iconTheme")
        if (!icon || !name) return icon
        const theme = iconThemes.get(name)
        if (!theme) return icon
        try {
            const own = theme(icon)
            return own ? { ...own, fallback: icon } : icon
        } catch (error) {
            problem(`the icon theme "${name}" failed: ${messageOf(error)}`)
            return icon
        }
    }

    // What a pick does to the launcher when it does not close it: it leads to more rows, or stays.
    function nextOf(row) {
        if (row.picker || row.keys || row.command === "quickOpen") return "level"
        return (row.after ?? commands.get(row.command)?.after) === "stay" ? "stay" : undefined
    }

    /** The whole text that Tab makes of the one in the field, or null: to the prefix of a list or a command, or what the row's source says. */
    function completionOf(level, row) {
        if (!row || !level?.query.trim()) return null
        const ofCommand = row.kind === "command" && !isOff(row.command) ? commands.get(row.command)?.prefix : undefined
        const whole = row.completion !== undefined ? level.query.slice(0, level.query.length - (level.text ?? "").length) + row.completion
            : !level.switches ? undefined : row.command === "quickOpen" ? row.args?.query : pickers.get(row.picker)?.prefix ?? ofCommand
        return whole && whole.length > level.query.length && whole.toLowerCase().startsWith(level.query.toLowerCase()) ? whole : null
    }

    /** The key entry that says what return does with a row, if there is one. In a question return is the answer, and an action is run. */
    function returnEntry(level, row) {
        const entry = level.answering || level.actions ? null : resolveKey("enter", row)
        return entry?.command === "quickOpen.accept" ? null : entry
    }

    const shortTitle = (id) => id === "quickOpen.showActions" ? "Commands" : id === "quickOpen" ? "Open" : commands.get(id)?.title?.replace(/…$/, "")

    // What return does with a row, in a word or two.
    function accepting(level, row) {
        const entry = returnEntry(level, row)
        if (entry && ![IN_BACKGROUND, WITHOUT_HISTORY].includes(entry.command)) return shortTitle(entry.command) ?? "Run"
        if (nextOf(row) === "level" || row.command?.startsWith("quickOpen")) return "Open"
        // An action and a command are their own title, which stands in the row.
        if (level.actions || row.kind === "command") return "Run"
        return shortTitle(row.command) ?? "Open"
    }

    /** The commands that the person wants below the rows, each with the `id` of its button. */
    const footerCommands = () => setting("quickOpen.footerCommands")
        .map((entry) => typeof entry === "string" ? { command: entry } : entry)
        .filter(({ command }) => commands.has(command))
        .map((entry) => ({ ...entry, id: entry.args ? `${entry.command} ${JSON.stringify(entry.args)}` : entry.command }))

    // Whether a command below the rows can do something now: one that takes an item has to take this one.
    function worksOn({ command: id, args = {} }, level, row) {
        if (id === "quickOpen.showActions" && level.actions) return false
        const command = commands.get(id)
        const items = Object.entries(command.args ?? {}).filter(([name, spec]) => (spec.kind || spec.when) && !(name in args))
        return when.evaluate(command.when, testOf(level, row)) && (!items.length || items.some(([, spec]) => accepts(spec, row)))
    }

    function footerButton({ id, command, title, args }, level, row) {
        const isAccept = id === "quickOpen.accept"
        const chord = isAccept ? "enter" : firstChord(command, testOf(level, row), args)
        const own = isAccept ? accepting(level, row) : shortTitle(command) ?? command
        return { id, label: title ?? own, keys: chord ? signs(chord) : [] }
    }

    /** The key that begins the selection mode, and selects a row in a question for several answers. */
    const tickChord = (level) => firstChord(SELECTION_MODE, testOf(level))

    /** What stands below the rows: which list it is or how many are selected, and the keys that help now. */
    function footerOf(level, index) {
        const row = level.shown[index]
        const isFirst = level.spec.name === setting("quickOpen.defaultPicker")
        const text = isSelecting(level) || level.picked.size ? `${level.picked.size} selected` : level.spec.step ?? (isFirst ? "" : level.spec.title ?? "")
        if (!row || row.enabled === false) return { text, buttons: [] }
        if (level.answering) return { text, buttons: [
            { id: "quickOpen.accept", label: level.picked.size ? "Done" : "Choose", keys: ["↩"] },
            ...(level.canPickMany ? [{ id: SELECTION_MODE, label: level.picked.has(rowKey(row)) ? "Deselect" : "Select", keys: signs(tickChord(level) ?? "") }] : []),
        ] }
        // The selection mode keeps its own line, as it says how to end it.
        const wanted = isSelecting(level) ? [] : footerCommands()
        if (wanted.length) return { text, buttons: wanted.filter((entry) => worksOn(entry, level, row)).map((entry) => footerButton(entry, level, row)) }
        const more = level.actions ? undefined : firstChord("quickOpen.showActions", testOf(level, row))
        const actions = more ? [{ id: "quickOpen.showActions", label: "Commands", keys: signs(more) }] : []
        if (isSelecting(level)) return { text, buttons: [
            { id: "quickOpen.accept", label: level.picked.has(rowKey(row)) ? "Deselect" : "Select", keys: ["↩"] }, ...actions,
            { id: "quickOpen.back", label: "Cancel", keys: ["esc"] },
        ] }
        const entry = level.actions ? null : resolveKey(SECOND, row)
        const second = entry && commands.has(entry.command) && worksOn(entry, level, row) ? [{ id: SECOND, label: shortTitle(entry.command) ?? "Run", keys: signs(SECOND) }] : []
        return { text, buttons: [{ id: "quickOpen.accept", label: accepting(level, row), keys: ["↩"] }, ...second, ...actions] }
    }

    /**
     * What to draw of a level. The highlighted row, the theme and the level behind this one are the kernel's to add.
     * @param {any} level Its `shown` are the rows
     * @param {any} spec The list that it shows now
     * @param {any} presenter What is going to draw it
     * @param {Record<string, any>} style
     */
    function viewOf(level, spec, presenter, style) {
        const numbers = setting("quickOpen.showRowKeys") && presenter.drawsKeys ? rowChords() : []
        const hasFooter = presenter.drawsFooter && style.footer !== false
        const screen = setting("quickOpen.screen")
        return {
            placeholder: [spec.placeholder ?? spec.title ?? "", !hasFooter && spec.step, level.canPickMany && !presenter.keysOnly && !hasFooter && tickChord(level) && `${symbols(tickChord(level))} selects several`].filter(Boolean).join(" · "),
            query: level.query,
            ...(spec.delay ? { delay: spec.delay } : {}),
            ...(screen !== kernelSettings["quickOpen.screen"].default ? { screen } : {}),
            ...(Object.keys(style).length ? { style } : {}),
            ...(presenter.drawsHint ? { hint: (index) => completionOf(level, level.shown[index]) } : {}),
            ...(presenter.drawsFooter ? { footer: (index) => footerOf(level, index) } : {}),
            rows: level.shown.map((row, index) => {
                const chord = numbers[index] ?? row.keybinding
                const isText = chord && !presenter.drawsKeys
                const picked = isSelecting(level) && row.enabled !== false ? level.picked.has(rowKey(row)) : undefined
                const isMarked = picked && !presenter.drawsChecks
                const shown = { label: row.label, description: isText || isMarked ? [isMarked && "✓", row.description, isText && symbols(chord)].filter(Boolean).join("  ") : row.description, icon: themed(row.icon), enabled: row.enabled !== false }
                // Ordered by what is typed, the rows of a section are no longer together.
                // What only a richer presenter draws is there when the row has it.
                const more = { kind: row.kind, id: row.id, picked, section: level.headings.get(row) ?? (level.positions.has(row) ? undefined : row.section), keybinding: chord && !isText ? signs(chord) : undefined, mnemonic: row.mnemonic, repeat: row.repeat, next: nextOf(row), positions: level.positions.get(row) }
                for (const [key, value] of Object.entries(more)) if (value !== undefined) shown[key] = value
                return shown
            }),
        }
    }

    return { completionOf, returnEntry, footerCommands, tickChord, viewOf }
}

module.exports = { create, rowKey, WITHOUT_HISTORY, IN_BACKGROUND, SECOND, SELECTION_MODE }
