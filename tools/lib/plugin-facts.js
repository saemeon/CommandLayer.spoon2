// What the shipped plugins declare, as on a Mac where every plugin is on, for the pages made from it.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin } = require("../../tests/fakehost.js")

const ROOT = path.join(__dirname, "..", "..")

// Declared text is plain text: `<id>` would be a tag, and a | ends a cell.
const prose = (text) => String(text).split(/(\$\{[^}]*\}|`[^`]*`)/)
    .map((part, index) => index % 2 ? (part.startsWith("`") ? part : `\`${part}\``) : part.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\*/g, "\\*"))
    .join("").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ")
const code = (text) => `\`${String(text).replace(/\|/g, "\\|")}\``
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => " --- |").join("")}`, ...rows.map((cells) => `| ${cells.join(" | ")} |`)].join("\n")

function shownDefault(value) {
    if (value === undefined || value === "" || JSON.stringify(value) === "[]" || JSON.stringify(value) === "{}") return ""
    const text = JSON.stringify(value)
    return text.length > 60 ? "a list" : code(text)
}

const settingsTable = (list) => table(["Setting", "Default", "What it does"], list.map(([key, declared]) => [code(key), shownDefault(declared.default), prose(declared.description ?? "")]))

const titled = (command) => String(command.title).replace(/ ?\$\{query\}/, "…")

/**
 * Plugins with what belongs to each, in the order of their names.
 * @param {((cl: any) => any)[]} modules
 * @param {Record<string, any>} [services] Of the stand-in for the host
 * @returns {{ plugins: any[], settings: [string, any][], pickers: any[], commands: any[], keybindings: any[], sources: any[], contextKeys: { name: string, plugin: string, isOfRow: boolean }[] }}
 */
function read(modules, services = {}) {
    /** @type {any} */
    let cl
    const names = []
    /** @type {{ name: string, plugin: string, isOfRow: boolean }[]} */
    let contextKeys = []
    const counted = modules.map((each) => (given) => {
        const made = each(given)
        names.push(made.name)
        contextKeys.push(...Object.entries(made.context ?? {}).map(([name, { item }]) => ({ name, plugin: made.name, isOfRow: Boolean(item) })))
        return made
    })
    // A plugin is asked for its name only once it is made, and the settings come before that.
    const load = (settings) => {
        names.length = 0
        contextKeys = []
        return setup([...counted, (given) => { cl = given; return { name: "facts" } }], {
            settings,
            // As on a Mac: a plugin sets a default only for a presenter that is there.
            services: { presenters: Object.fromEntries(["richChooser", "grid", "keyPanel"].map((name) => [name, { isAvailable: () => true, show() {}, update() {}, hide() {}, highlighted: () => 0 }])), ...services },
        })
    }
    load(null)
    const { kernel } = load(JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))))
    const settings = Object.entries(kernel.settingsSchema().properties)
    const commands = kernel.getCommands()
    const keybindings = kernel.getKeybindings()
    // Those that a list can name. One for `cmd+k` is asked for a row, and is in no list.
    const sources = kernel.getSources().filter(({ mode }) => mode !== "actions").map(({ name, kinds = [], mode, plugin: from, pickers: shownIn = [] }) => {
        const shown = kernel.getPickers().filter((picker) => (picker.sources?.includes(name) || shownIn.includes(picker.name)) && !picker.without?.includes(name))
        return { name, kinds, mode, plugin: from, lists: shown.map(({ title }) => title), names: shown.map((picker) => picker.name) }
    }).sort((a, b) => a.name.localeCompare(b.name, "en"))
    const plugins = cl.getPlugins().filter((each) => names.includes(each.name)).sort((a, b) => a.displayName.localeCompare(b.displayName, "en")).map((each) => {
        const own = commands.filter((command) => command.plugin === each.name && command.title)
        const pickers = kernel.getPickers().filter((picker) => picker.plugin === each.name && (picker.prefix || picker.palette !== false)).sort((a, b) => a.title.localeCompare(b.title, "en"))
        return {
            ...each, pickers,
            commands: own.map((command) => ({
                id: command.id, title: titled(command), category: command.category, description: command.description ?? "", prefix: command.prefix ?? "", args: Object.keys(command.args ?? {}),
                keys: keybindings.filter((entry) => entry.command === command.id && !entry.args).map(({ key }) => key),
            })).sort((a, b) => a.title.localeCompare(b.title, "en")),
            prefixes: [
                ...pickers.filter((picker) => picker.prefix).map((picker) => ({ prefix: picker.prefix, opens: picker.title })),
                ...own.filter((command) => command.prefix).map((command) => ({ prefix: command.prefix, opens: `${command.category}: ${titled(command)}` })),
            ],
            sources: sources.filter((source) => source.plugin === each.name),
            isOff: settings.some(([key, declared]) => key === `${each.name}.enabled` && declared.default === false),
            settings: settings.filter(([key]) => key.startsWith(`${each.name}.`) && key !== `${each.name}.enabled`),
        }
    })
    return { plugins, settings, pickers: kernel.getPickers(), commands, keybindings, sources, contextKeys }
}

const shipped = () => read(fs.readdirSync(path.join(ROOT, "CommandLayer.spoon2", "plugins")).map((file) => plugin(file.replace(/\.js$/, ""))))

module.exports = { ROOT, prose, code, table, settingsTable, read, shipped }
