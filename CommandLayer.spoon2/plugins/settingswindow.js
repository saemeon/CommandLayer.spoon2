// The settings window: the lists of the launcher and every declared setting, changed in the person's
// own files. The page only shows; what it may change is decided here.

"use strict"

const jsoncedit = require("../lib/jsoncedit.js")
const jsonc = require("../lib/jsonc.js")
const { normalizeKey, editsText } = require("../core/settings.js")

const FILES = { settings: "settings.json", keybindings: "keybindings.json" }
const LIST_FIELDS = ["title", "prefix", "sources", "sections", "order", "enabled"]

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

function plugin(cl) {
    let disposed = false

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

    const opens = (picker, entry) => entry.command === "quickOpen" && (entry.args?.picker === picker.name || (picker.prefix && entry.args?.query === picker.prefix))

    // What a key of the page runs: `{ command }` for a command without args, `{ name }` for a list,
    // which opens by its name or by its prefix as its text.
    /** @param {{ command?: string, name?: string }} what */
    function targetOf({ command, name }) {
        if (command === undefined) {
            const picker = pickerOf(name)
            return { entry: { command: "quickOpen", args: { picker: name } }, is: (entry) => opens(picker, entry) }
        }
        if (!cl.getCommands().some((each) => each.id === command)) throw new Error(`There is no command "${command}"`)
        return { entry: { command }, is: (entry) => entry.command === command && entry.args === undefined }
    }
    // The keys of the launcher itself, bound where Hammerspoon loads the Spoon.
    const entryKeys = () => (cl.host.entryKeys?.() ?? []).map((key) => ({ key: normalizeKey(key) ?? key, global: true, fixed: true }))
    const keysFor = (what) => {
        const { is } = targetOf(what)
        return cl.getKeybindings().filter(is).map((entry) => ({ key: entry.chord, global: entry.global, when: entry.when, own: entry.source === FILES.keybindings }))
    }

    // `browser.tabs` as "Browser: Tabs". The kernel's own source has no plugin.
    function labelOf({ name, plugin: owner }) {
        const by = cl.getPlugins().find((each) => each.name === owner)?.displayName ?? ""
        const part = (owner ? name.slice(owner.length + 1) : name).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase())
        return [by, part].filter(Boolean).join(": ")
    }

    function state() {
        const changes = writtenPickers()
        const sources = cl.getSources()
        const lists = cl.getPickers().map((picker) => {
            const named = list(picker.sources)
            const joined = sources.filter((source) => list(source.pickers).includes(picker.name) && !named.includes(source.name)).map((source) => source.name)
            return {
                name: picker.name, title: picker.title ?? "", prefix: picker.prefix ?? "", description: picker.description ?? (picker.placeholder === picker.title ? "" : picker.placeholder ?? ""),
                panel: Boolean(picker.commands), own: picker.plugin === FILES.settings, enabled: true, order: picker.order ?? "",
                sources: named.filter((name) => !list(picker.without).includes(name)), joined: joined.filter((name) => !list(picker.without).includes(name)), without: list(picker.without), sections: list(picker.sections), keys: [...(picker.name === cl.setting("quickOpen.defaultPicker") ? entryKeys() : []), ...keysFor({ name: picker.name })], changed: Object.keys(changes[picker.name] ?? {}),
            }
        })
        const off = Object.entries(changes).filter(([, change]) => change?.enabled === false)
            .map(([name, change]) => ({ name, title: change.title ?? name, enabled: false }))
        // A submenu of a panel is named after it (`lib/panel.js`), so it belongs on the panel's page.
        const all = [...lists, ...off]
        const parentOf = (entry) => entry.panel ? undefined : all.filter((each) => entry.name.startsWith(`${each.name}.`)).sort((a, b) => a.name.length - b.name.length)[0]?.name
        return {
            lists: all.map((entry) => ({ ...entry, parent: parentOf(entry) })),
            sources: sources.map((source) => ({ name: source.name, label: labelOf(source), list: source.mode === "list" })).sort((a, b) => a.label.localeCompare(b.label)),
            plugins: cl.getPlugins(),
            commands: cl.getCommands().filter((command) => command.title).map((command) => ({
                id: command.id, plugin: command.plugin, title: command.title.replace("${query}", "…"), keys: keysFor({ command: command.id }),
            })),
            settings: cl.getConfiguration().filter(({ key }) => key !== "pickers")
                .map(({ key, type, properties, enum: values, enumItemLabels: labels, description, default: standard, value, modified }) => ({ key, type, properties, values, labels, description, standard, value, modified })),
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
            if (value !== null) {
                if (typeof value !== declared.type || (declared.type === "number" && !Number.isFinite(value))) throw new Error(`${name} must be ${declared.type}`)
                if (declared.enum && !declared.enum.includes(value)) throw new Error(`${name} does not take "${value}"`)
                if (declared.format === "color-hex" && !/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) throw new Error(`${name} must be a colour such as #FF9500`)
                if (value < declared.minimum || value <= declared.exclusiveMinimum) throw new Error(`${name} is too small`)
            }
            write("settings", property === undefined ? [key] : [key, property], value ?? undefined)
        },
        /** One field of a list; without a value it is as shipped again. */
        list({ name, field, value }) {
            if (!LIST_FIELDS.includes(field)) throw new Error(`"${field}" cannot be changed here`)
            if (!(name in writtenPickers())) pickerOf(name)
            if (field === "prefix") {
                checkPrefix(name, value)
                keepKeys(pickerOf(name))
            }
            write("settings", ["pickers", name, field], value ?? undefined)
        },
        /** A source out of a list: one the person added goes, one of the shipped list or a plugin is left out. */
        leaveOut({ name, source }) {
            const picker = pickerOf(name)
            const own = writtenPickers()[name] ?? {}
            if (list(own.sources).includes(source)) write("settings", ["pickers", name, "sources"], list(own.sources).filter((each) => each !== source))
            if (!list(own.sources).includes(source) || list(cl.getSources().find((each) => each.name === source)?.pickers).includes(name)) {
                write("settings", ["pickers", name, "without"], [...new Set([...list(picker.without), source])])
            }
            const sections = list(own.sections)
            if (sections.some((section) => section?.source === source)) write("settings", ["pickers", name, "sections"], sections.filter((section) => section?.source !== source))
        },
        putBack({ name, source }) {
            const left = list(pickerOf(name).without).filter((each) => each !== source)
            write("settings", ["pickers", name, "without"], left.length ? left : undefined)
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
        edit({ file }) { return cl.executeCommand(file === "keybindings" ? "workbench.openKeybindings" : "workbench.openSettings") },
    }

    /**
     * Answers one message of the page: `{ state }`, `{ done }` or `{ error }`.
     * @param {string} text JSON, since an object loses the order of its fields on the way here
     */
    function handle(text) {
        try {
            const message = JSON.parse(text)
            if (message?.do === "state") return { state: JSON.stringify(state()) }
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
        description: "This window.",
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
