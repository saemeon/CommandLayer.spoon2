/**
 * ## Changelog
 *
 * - 0.2.1 (2027-01-02): No change for you: shared code.
 * - 0.2.0 (2027-01-02): Explain Key… says what a key runs, or why it does nothing.
 *
 * ## For keys and plugins of your own
 *
 * - `developer.explainKey` with `{ key }`, `developer.showLogs` (through `hammerspoon.openConsole`), `developer.setLogLevel` with `{ level }`, `developer.inspectContextKeys` with `{ key }`, `developer.showPerformance` with `{ name }`, `developer.resetPerformance`.
 */

// A look into the running launcher: its log and how much reaches it, the context keys, and where
// the time goes.

"use strict"

const { normalizeKey } = require("../core/settings.js")
const { symbols } = require("../lib/chord.js")
const { nameOf } = require("../lib/paths.js")

// Long enough to recognise a value, short enough for one line.
const SHORT = 60

// These can hold anything, a password too, and the list is on screen: only their length is shown.
const PRIVATE_KEYS = ["clipboard", "selectedText"]

const counted = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`

// By code points, which stays quick for a clipboard of megabytes.
const lengthOf = (text) => counted([...text].length, "character")

// Cuts between whole characters as a person sees them, so an emoji of several parts stays whole.
function cut(text) {
    const line = text.trim().replace(/\s+/g, " ")
    let count = 0
    for (const { index } of new Intl.Segmenter().segment(line)) {
        if (count === SHORT) return `${line.slice(0, index)}…`
        count++
    }
    return line
}

// One value in full: a text, an item by its label, a selection of several files by their names.
function describe(value) {
    if (value === undefined || value === null) return "No value"
    if (typeof value === "function") return "A function"
    if (typeof value !== "object") return value === "" ? "Empty text" : String(value)
    if (value.kind === "text") return lengthOf(String(value.text ?? ""))
    const several = Array.isArray(value) ? value.map(describe) : value.paths?.length > 1 ? value.paths.map(nameOf) : null
    if (several) return several.length ? `${counted(several.length, "item")}: ${several.join(", ")}` : "0 items"
    return typeof value.label === "string" ? value.label : counted(Object.keys(value).length, "field")
}

/**
 * Gives a context key's value as one line holds it.
 * @param {string} key
 * @param {any} value
 * @returns {string}
 */
function shortValue(key, value) {
    if (!PRIVATE_KEYS.includes(key) || value === undefined || value === null) return cut(describe(value))
    const text = typeof value === "string" ? value : value.text
    return typeof text === "string" ? lengthOf(text) : "Not shown"
}

const ms = (value) => `${Math.round(value)} ms`

function plugin(cl) {
    // `key` keeps a row's place from the history of another list's row with the same label.
    const levelRows = () => cl.getLogLevels().map((level) => ({
        key: `developer.level:${level}`, label: level, value: level, description: level === cl.getLogLevel() ? "Current level" : undefined,
    }))

    const contextRows = (values, ctx) => Promise.all(cl.getContextKeys().map(async (key) => ({
        key: `developer.contextKey:${key}`, label: key, value: key, description: shortValue(key, await cl.contextValue(ctx, key)),
    })))

    function timingRows() {
        const rows = cl.getPerformance().map(({ name, count, median, max, last }) => ({
            key: `developer.timing:${name}`, label: name, value: name,
            description: `${count}× · median ${ms(median)} · max ${ms(max)} · last ${ms(last)}`,
        }))
        return rows.length ? rows : [{ label: "Nothing recorded", enabled: false }]
    }

    /** Each entry of a key as a row, in the order in which the launcher looks at them: what it runs, or why not. */
    async function keyRows({ key }, ctx) {
        const entries = await cl.explainKey(key, ctx)
        if (!entries) return [{ label: `"${key}" is not a key`, description: "Write it as in keybindings.json, such as cmd+enter", enabled: false }]
        const opens = (cl.host.entryKeys?.() ?? []).some((each) => normalizeKey(each) === normalizeKey(key)) ? [{ label: "Open the launcher", description: "Runs · In every app · init.js" }] : []
        if (!entries.length && !opens.length) return [{ label: `The launcher has nothing for ${symbols(normalizeKey(key))}`, description: "If the key does something, it belongs to macOS or another app" }]
        const titles = new Map(cl.getCommands().map(({ id, title }) => [id, title]))
        // With the launcher open, its own keys come before those for every app.
        const first = {}
        return [...opens, ...[false, true].flatMap((global) => entries.filter((entry) => Boolean(entry.global) === global)).map((entry) => {
            const { chord, command, args, when, global, by, fails, depends, source } = entry
            const title = titles.get(command) ?? command
            const before = first[`${global} ${chord}`]
            const state = by ? `Taken away by ${by}`
                : fails.length ? `Does not run, as this is not true now: ${fails.join(" && ")}`
                : before ? `Does not run, as ${before} comes first`
                : depends.length ? `Runs where ${depends.join(" && ")}` : "Runs"
            if (state === "Runs") first[`${global} ${chord}`] = title
            const about = [state, args && JSON.stringify(args), global ? "In every app" : "In the open launcher", source]
            return { key: `developer.key:${chord} ${command} ${when}`, label: chord.includes(" ") ? `${symbols(chord)}  ${title}` : title, description: about.filter(Boolean).join(" · ") }
        })]
    }

    const command = (id, title, symbol, more) => ({ id: `developer.${id}`, title, category: "Developer", icon: { symbol }, ...more })

    return {
        name: "developer", displayName: "Developer Tools", version: "0.2.1",
        description: "Helps to find out why something in the launcher does not work: shows its log, what a key runs or why it does nothing, the value of every context key and how long each part takes, and sets how much the log holds.",
        categories: ["The Launcher"],
        commands: [
            command("showLogs", "Show Logs", "terminal", { run: () => cl.executeCommand("hammerspoon.openConsole") }),
            command("setLogLevel", "Set Log Level…", "line.3.horizontal.decrease", {
                args: { level: { placeholder: "Log level", options: levelRows } },
                run: ({ level }) => {
                    if (cl.getLogLevels().includes(level)) cl.setLogLevel(level)
                    else cl.alert(`There is no log level "${level}"`)
                },
            }),
            command("inspectContextKeys", "Inspect Context Keys", "key", {
                args: { key: { placeholder: "Context keys", empty: "No context keys", options: contextRows } },
                run: async ({ key }, ctx) => {
                    if (cl.getContextKeys().includes(key)) cl.alert(`${key}: ${shortValue(key, await cl.contextValue(ctx, key))}`)
                    else cl.alert(`There is no context key "${key}"`)
                },
            }),
            command("explainKey", "Explain Key…", "keyboard", {
                description: "Says what a key runs, or why it does nothing.", keywords: ["keybinding", "shortcut", "hotkey", "troubleshoot"],
                args: { key: { text: true, placeholder: "A key, such as cmd+enter" }, entry: { placeholder: "What counts first is at the top", options: keyRows } },
                run: ({ entry }) => cl.alert(typeof entry === "string" ? entry : `${entry.label}: ${entry.description}`),
            }),
            command("showPerformance", "Show Performance", "speedometer", {
                args: { name: { placeholder: "Slowest first", options: timingRows } },
                run: ({ name }) => {
                    const timing = cl.getPerformance().find((each) => each.name === name)
                    if (!timing) { cl.alert(`Nothing recorded for "${name}"`); return }
                    const { count, total, median, p90, max, last } = timing
                    cl.alert(`${name}: ${count}× · total ${ms(total)} · median ${ms(median)} · p90 ${ms(p90)} · max ${ms(max)} · last ${ms(last)}`)
                },
            }),
            command("resetPerformance", "Reset Performance", "arrow.counterclockwise", {
                run: () => { cl.resetPerformance(); cl.alert("Performance figures cleared") },
            }),
        ],
    }
}

module.exports = Object.assign(plugin, { shortValue })
