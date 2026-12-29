// The settings window: the lists of the launcher and every declared setting, changed in the person's
// own files. The page only shows; what it may change is decided here.

"use strict"

const jsoncedit = require("../lib/jsoncedit.js")
const jsonc = require("../lib/jsonc.js")
const { normalizeKey, editsText, checkValue } = require("../core/settings.js")

const FILES = { settings: "settings.json", keybindings: "keybindings.json" }
// Changed by the switches (`show`) or in the file.
const NOT_A_FIELD = ["without", "commands"]

const list = (value) => value === undefined ? [] : [value].flat()
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * A name for a new list, made from its title.
 * @param {string} title
 * @param {string[]} taken
 * @returns {string}
 */
function nameFor(title, taken) {
    const base = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "list"
    let name = base
    for (let n = 2; taken.includes(name); n++) name = `${base}-${n}`
    return name
}

/** Throws when a value is not what a declaration, in JSON Schema's words, takes. */
function check(name, declared, value) {
    const wrong = checkValue(value, declared)
    if (wrong) throw new Error(`${name} ${wrong}`)
    if (Array.isArray(value) && declared.items) value.forEach((each, index) => check(`${name} ${index + 1}`, declared.items, each))
    if (Array.isArray(value) && (value.length < declared.minItems || value.length > declared.maxItems)) throw new Error(`${name} needs ${declared.minItems} values`)
    for (const field of isObject(value) ? declared.required ?? [] : []) if (value[field] === undefined || value[field] === "") throw new Error(`${name} needs a ${field}`)
    if (isObject(value) && declared.additionalProperties) {
        for (const [key, each] of Object.entries(value)) check(`${name}, ${key}`, declared.additionalProperties, each)
    } else if (isObject(value) && declared.properties) {
        for (const [key, each] of Object.entries(value)) {
            if (!declared.properties[key]) throw new Error(`${name} has no "${key}"`)
            check(`${name}, ${key}`, declared.properties[key], each)
        }
    }
}

function plugin(cl) {
    let disposed = false

    const listSchema = () => cl.getConfiguration().find((setting) => setting.key === "pickers")?.additionalProperties.properties

    const readFile = (file) => jsonc.parse(cl.host.readUserFile(FILES[file]) ?? "")
    const writtenPickers = () => {
        const { value } = readFile("settings")
        return isObject(value?.pickers) ? value.pickers : {}
    }

    // Changes one value in a file as it is on the disk now. A mistake in it is the person's to solve.
    function write(file, path, value) {
        const { text, error } = jsoncedit.set(cl.host.readUserFile(FILES[file]), path, value)
        if (error) throw new Error(`${FILES[file]} was not changed: ${error}`)
        if (cl.host.writeUserFile(FILES[file], text) === false) throw new Error(`${FILES[file]} could not be written`)
    }

    const opens = (picker, entry) => entry.command === "quickOpen" && ((entry.args === undefined ? cl.setting("quickOpen.defaultPicker") : entry.args?.picker) === picker.name || (picker.prefix && entry.args?.query === picker.prefix))

    // What a key of the page runs: `{ command, args }` for a command, `{ name }` for a list, which
    // opens by its name or by its prefix as its text.
    /** @param {{ command?: string, args?: any, name?: string }} what */
    function targetOf({ command, args, name }) {
        if (command === undefined) {
            const picker = pickerOf(name)
            return { entry: { command: "quickOpen", args: { picker: name } }, is: (entry) => opens(picker, entry) }
        }
        // A key whose command is gone can still be taken out.
        if (![...cl.getCommands().map((each) => each.id), ...cl.getKeybindings().map((entry) => entry.command)].includes(command)) throw new Error(`There is no command "${command}"`)
        return { entry: { command, ...(args === undefined ? {} : { args }) }, is: (entry) => entry.command === command && JSON.stringify(entry.args) === JSON.stringify(args) }
    }
    // The keys of the launcher itself, bound where Hammerspoon loads the Spoon.
    const entryKeys = () => (cl.host.entryKeys?.() ?? []).map((key) => ({ key: normalizeKey(key) ?? key, global: true, fixed: true }))
    const keysFor = (what) => {
        const { is } = targetOf(what)
        return cl.getKeybindings().filter(is).map((entry) => ({ key: entry.chord, global: entry.global, when: entry.when, own: entry.source === FILES.keybindings }))
    }

    const titleOf = (command) => [command.category, command.title.replace("${query}", "…")].filter(Boolean).join(": ")

    // Every key in effect with what it runs, then the commands and lists without a key.
    function keyTable() {
        const pickers = cl.getPickers()
        const commands = cl.getCommands().filter((command) => command.title)
        const listRow = (picker) => ({ what: { name: picker.name }, plugin: picker.plugin, label: picker.title ?? picker.name, note: `quickOpen ${JSON.stringify({ picker: picker.name })}` })
        const commandRow = (id, args) => {
            const command = commands.find((each) => each.id === id)
            return { what: { command: id, args }, plugin: command?.plugin, label: command ? titleOf(command) : id, note: [id, args && JSON.stringify(args)].filter(Boolean).join(" ") }
        }
        const start = pickers.find((picker) => picker.name === cl.setting("quickOpen.defaultPicker"))
        const bound = cl.getKeybindings().map((entry) => {
            const picker = pickers.find((each) => opens(each, entry))
            return { ...(picker ? listRow(picker) : commandRow(entry.command, entry.args)), key: entry.chord, global: entry.global, when: entry.when, source: entry.source.replace(/^plugin /, "") }
        })
        const rows = [...(start ? entryKeys().map((key) => ({ ...listRow(start), ...key, source: "init.js" })) : []), ...bound]
        const taken = new Set(rows.map((row) => JSON.stringify(row.what)))
        const byLabel = (a, b) => a.label.localeCompare(b.label)
        const free = [...pickers.map(listRow), ...commands.map((command) => commandRow(command.id))].filter((row) => !taken.has(JSON.stringify(row.what)))
        return [...rows.sort(byLabel), ...free.sort(byLabel)]
    }

    // `browser.tabs` as "Browser: Tabs". The kernel's own source has no plugin.
    function labelOf({ name, plugin: owner }) {
        const by = cl.getPlugins().find((each) => each.name === owner)?.displayName ?? ""
        const part = (owner ? name.slice(owner.length + 1) : name).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase())
        return [by, part].filter(Boolean).join(": ")
    }

    // What a switch can name among some rows: each command or list they lead to, once.
    function elementsOf(rows) {
        const found = new Map()
        for (const row of rows) {
            const name = row?.picker ?? row?.command
            const known = cl.getPickers().find((each) => each.name === row?.picker) ?? cl.getCommands().find((each) => each.id === row?.command)
            if (!known) continue
            const title = (known.title ?? name).replace("${query}", "…")
            found.set(name, { name, label: found.has(name) ? title : row.label ?? row.title ?? title })
        }
        return [...found.values()]
    }

    function state() {
        const changes = writtenPickers()
        const fields = Object.keys(listSchema()).filter((field) => !NOT_A_FIELD.includes(field))
        const sources = cl.getSources()
        const lists = cl.getPickers().map((picker) => {
            const named = list(picker.sources)
            const joined = sources.filter((source) => list(source.pickers).includes(picker.name) && !named.includes(source.name)).map((source) => source.name)
            return {
                name: picker.name, title: picker.title ?? "", prefix: picker.prefix ?? "", description: picker.description ?? (picker.placeholder === picker.title ? "" : picker.placeholder ?? ""),
                panel: Boolean(picker.commands), own: picker.plugin === FILES.settings, enabled: true, values: Object.fromEntries(fields.map((field) => [field, picker[field]])),
                sources: named, joined, without: list(picker.without), entries: elementsOf(list(picker.commands).map((entry) => typeof entry === "string" ? { command: entry } : entry)), keys: [...(picker.name === cl.setting("quickOpen.defaultPicker") ? entryKeys() : []), ...keysFor({ name: picker.name })], changed: Object.keys(changes[picker.name] ?? {}),
            }
        })
        // A list that is off is known only from the plugin that declares it.
        const declaredBy = (name) => cl.getPlugins().find((each) => each.pickers.some((picker) => picker.name === name))
        const off = Object.entries(changes).filter(([, change]) => change?.enabled === false)
            .map(([name, change]) => ({ name, title: change.title ?? declaredBy(name)?.pickers.find((picker) => picker.name === name).title ?? name, enabled: false, values: { enabled: false }, changed: Object.keys(change) }))
        // A submenu of a panel is named after it (`lib/panel.js`), so it belongs on the panel's page.
        const all = [...lists, ...off]
        const parentOf = (entry) => entry.panel ? undefined : all.filter((each) => entry.name.startsWith(`${each.name}.`)).sort((a, b) => a.name.length - b.name.length)[0]?.name
        return {
            lists: all.map((entry) => ({ ...entry, parent: parentOf(entry), plugin: declaredBy(entry.name)?.name })),
            sources: sources.map((source) => ({ name: source.name, label: labelOf(source), list: source.mode === "list" })).sort((a, b) => a.label.localeCompare(b.label)),
            fields: Object.fromEntries(fields.map((field) => [field, listSchema()[field]])),
            plugins: cl.getPlugins(),
            // One without a title is run by other plugins, and is known by its id.
            commands: cl.getCommands().map((command) => ({
                id: command.id, plugin: command.plugin, title: command.title?.replace("${query}", "…"), label: command.title ? titleOf(command) : command.id, keys: keysFor({ command: command.id }),
            })).sort((a, b) => a.label.localeCompare(b.label)),
            keybindings: keyTable(),
            settings: cl.getConfiguration().filter(({ key }) => key !== "pickers"),
            problems: cl.getProblems().map((problem) => `${problem.source}: ${problem.message}`),
            unreadable: Object.keys(FILES).filter((file) => readFile(file).error).map((file) => FILES[file]),
        }
    }

    const pickerOf = (name) => {
        const picker = cl.getPickers().find((each) => each.name === name)
        if (!picker) throw new Error(`There is no list "${name}"`)
        return picker
    }

    function checkPrefix(name, prefix) {
        const other = prefix && cl.getPickers().find((each) => each.name !== name && each.prefix === prefix)
        if (other) throw new Error(`"${prefix}" already opens ${other.title ?? other.name}`)
    }

    // A key that types the prefix would type the old one, so it opens the list by its name from now on.
    function keepKeys(picker) {
        const typed = (entry) => entry?.command === "quickOpen" && picker.prefix && entry.args?.query === picker.prefix
        for (const entry of cl.getKeybindings().filter(typed)) {
            const own = entry.source === FILES.keybindings ? list(readFile("keybindings").value).findIndex((each) => typed(each) && normalizeKey(each.key) === entry.chord) : -1
            if (own >= 0) write("keybindings", [own, "args"], { picker: picker.name })
            else write("keybindings", [-1], { key: entry.chord, command: "quickOpen", args: { picker: picker.name }, ...(entry.when ? { when: entry.when } : {}), ...(entry.global ? { global: true } : {}) })
        }
    }

    const changes = {
        /** A setting, or one property of it; without a value it goes back to its default. */
        set({ key, property, value }) {
            const setting = cl.getConfiguration().find((entry) => entry.key === key)
            const declared = property === undefined ? setting : setting?.properties?.[property]
            const name = property === undefined ? key : `${key}.${property}`
            if (!declared) throw new Error(`There is no setting "${name}"`)
            if (value !== null) check(name, declared, value)
            write("settings", property === undefined ? [key] : [key, property], value ?? undefined)
        },
        /** One field of a list; without a value it is as shipped again. */
        list({ name, field, value }) {
            const declared = listSchema()[field]
            if (!declared || NOT_A_FIELD.includes(field)) throw new Error(`"${field}" cannot be changed here`)
            if (value !== null) check(field, declared, value)
            if (!(name in writtenPickers())) pickerOf(name)
            if (field === "prefix") {
                checkPrefix(name, value)
                keepKeys(pickerOf(name))
            }
            write("settings", ["pickers", name, field], value ?? undefined)
        },
        /** Switches a source, a command or a list on or off in one list; only what is off is written. */
        show({ name, element, value }) {
            const picker = pickerOf(name)
            const left = list(picker.without).filter((each) => each !== element)
            if (!value) left.push(element)
            write("settings", ["pickers", name, "without"], left.length ? left : undefined)
            const sections = list(writtenPickers()[name]?.sections)
            if (!value && sections.some((section) => section?.source === element)) write("settings", ["pickers", name, "sections"], sections.filter((section) => section?.source !== element))
        },
        /** Back to the shipped list; a list of the person's own goes. */
        reset({ name }) { write("settings", ["pickers", name], undefined) },
        create({ title, prefix, sources }) {
            if (typeof title !== "string" || title.trim() === "") throw new Error("A list needs a title")
            checkPrefix("", prefix)
            const name = nameFor(title, [...cl.getPickers().map((picker) => picker.name), ...Object.keys(writtenPickers())])
            write("settings", ["pickers", name], { title: title.trim(), ...(prefix ? { prefix } : {}), sources: list(sources) })
            return { name }
        },
        /** A key for a list, `{ name }`, or a command, `{ command }`. */
        addKey({ key, global, ...what }) {
            const { entry } = targetOf(what)
            const chord = normalizeKey(key)
            if (!chord) throw new Error(`"${key}" is not a key, such as cmd+shift+l`)
            if (editsText(chord.split(" ")[0])) throw new Error(`${chord} is a key the search field needs`)
            const taken = cl.getKeybindings().find((entry) => entry.chord === chord && !entry.when)
            if (taken) throw new Error(`${chord} already runs ${taken.command}${taken.args ? ` ${JSON.stringify(taken.args)}` : ""}`)
            write("keybindings", [-1], { key: chord, ...entry, ...(global || chord.includes(" ") ? { global: true } : {}) })
        },
        /** Takes the person's own entry out, or switches a shipped one off. */
        removeKey({ key, ...what }) {
            const { entry: { command }, is } = targetOf(what)
            const found = keysFor(what).find((entry) => entry.key === key)
            if (!found) throw new Error(`${key} does not run this`)
            if (!found.own) {
                write("keybindings", [-1], { key, command: `-${command}` })
                return
            }
            const { value } = readFile("keybindings")
            const index = list(value).findLastIndex((entry) => entry && is(entry) && normalizeKey(entry.key) === key)
            write("keybindings", [index], undefined)
        },
        // The page names a link; only an address that a plugin declares is opened.
        open({ plugin: name, link }) {
            const url = cl.getPlugins().find((each) => each.name === name)?.links[link]
            if (!url) throw new Error(`there is no link "${link}"`)
            return cl.executeCommand("system.open", { target: url })
        },
        edit({ file }) { return cl.executeCommand(file === "keybindings" ? "workbench.openKeybindings" : "workbench.openSettings") },
    }

    /**
     * Answers one message of the page: `{ state }`, `{ done }`, `{ error }`, or a promise of `{ elements }`.
     * @param {string} text JSON, since an object loses the order of its fields on the way here
     */
    function handle(text) {
        try {
            const message = JSON.parse(text)
            if (message?.do === "state") return { state: JSON.stringify(state()) }
            if (message?.do === "elements") {
                return cl.getRows(message.source).then((rows) => ({ elements: JSON.stringify(elementsOf(rows)) }), (error) => ({ error: error.message }))
            }
            if (!Object.hasOwn(changes, message?.do)) throw new Error("The page asked for something unknown")
            const result = /** @type {any} */ (changes)[message.do](message)
            return { done: true, name: result?.name ?? null }
        } catch (error) {
            return { error: error.message }
        }
    }

    // The settings are known only after every plugin has loaded.
    cl.host.after?.(0, () => { if (!disposed && cl.setting("enabled") === true) cl.host.settingsWindow.connect(handle) })

    return {
        name: "settingswindow", displayName: "Settings Window",
        description: "This window. Shows every setting, list and key, and writes your changes to settings.json and keybindings.json.",
        commands: [{
            id: "settingswindow.open", title: "Open Settings", category: "Preferences", icon: { symbol: "gearshape" },
            run: () => { if (!cl.host.settingsWindow.open()) cl.alert("The settings window needs macOS 26 or later") },
        }],
        dispose() {
            disposed = true
            cl.host.settingsWindow?.disconnect(handle)
        },
    }
}

module.exports = Object.assign(plugin, { nameFor })
