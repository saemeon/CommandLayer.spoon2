/**
 * ## Changelog
 *
 * - 0.6.0 (2027-01-02): `Show Problems` opens the window at its page Problems.
 * - 0.5.2 (2027-01-02): The changelog is a section of its own, no longer folded.
 * - 0.5.1 (2027-01-02): The changelog is at the bottom of the page of a plugin.
 * - 0.5.0 (2027-01-02): Shows a picture of each theme and layout, and a click chooses it.
 * - 0.4.1 (2027-01-02): The section Plugins is called Extensions, and `Configure Plugin` is `Configure Extension`. Its id stays.
 * - 0.4.0 (2027-01-02): Shows the active profile, and writes your changes into it.
 * - 0.3.0 (2027-01-02): Shows and changes what a plugin keeps in a file of its own, such as your tasks and snippets.
 * - 0.2.0 (2027-01-02): Shows what to do first and the changelog on the page of a plugin.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `canHaveKeybinding`, `canConfigureCommand`, `canConfigurePlugin`.
 * - `settingswindow.open` with `{ page }`, such as `"problems"`, `"keys"` or `"set:files"`, which gives `true` once the window is open; `settingswindow.setKeybinding`, `settingswindow.configureCommand` and `settingswindow.configurePlugin` with `{ row }`, `settingswindow.set` with `{ key, value }` for a plugin with a switch of its own, which gives `true` once it is written; it alone writes the person's files, through `lib/jsoncedit.js`.
 */

// The settings window: the lists of the launcher and every declared setting, changed in the person's
// own files. The page only shows; what it may change is decided here.

"use strict"

const jsoncedit = require("../lib/jsoncedit.js")
const jsonc = require("../lib/jsonc.js")
const { clean, words } = require("../core/schema.js")
const { whatRuns } = require("../lib/whatruns.js")
const { sectionsOf, supported } = require("../lib/plugintext.js")
const { normalizeKey, isSequence, editsText, FOR_ALL } = require("../core/settings.js")

const FILES = { settings: "settings.json", keybindings: "keybindings.json" }
// Changed by the switches (`show`) or in the file.
const NOT_A_FIELD = ["without", "commands"]

const list = (value) => value === undefined ? [] : [value].flat()
// A prefix that is a word would take over what starts like it: "work" and "workbench".
const spaced = (prefix) => /[\p{L}\p{N}]$/u.test(prefix ?? "") ? `${prefix} ` : prefix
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

/** Throws when a value is not what its declaration takes. */
function check(name, declared, value) {
    const [mistake] = clean(value, declared, name).mistakes
    if (mistake) throw new Error(mistake)
}

function plugin(cl) {
    let disposed = false

    const listSchema = () => cl.getConfiguration().find((setting) => setting.key === "pickers")?.additionalProperties.properties

    // A setting that counts in all profiles is in the file of the default one, "". Otherwise it is the active profile's.
    const profileFor = (file, key) => file === "settings" && (key === FOR_ALL || list(cl.setting(FOR_ALL)).includes(key)) ? "" : undefined
    const readFile = (file, key) => jsonc.parse(cl.host.readUserFile(FILES[file], profileFor(file, key)) ?? "")
    const writtenPickers = () => {
        const { value } = readFile("settings", "pickers")
        return isObject(value?.pickers) ? value.pickers : {}
    }

    // What a plugin keeps in a file of its own, as settings: known by the same kind of key, and written there.
    function fileSettings() {
        return cl.getPlugins().flatMap(({ name, files }) => Object.entries(files).map(([key, { shownWith, ...declared }]) => ({ key: `${name}.${key}`, shownWith, ...declared })))
            .filter(({ shownWith }) => !shownWith || cl.setting(shownWith) === true)
            .map((setting) => {
                const { value, error } = jsonc.parse((setting.isReadOnly ? cl.host.fs?.read(cl.host.expand(setting.file)) : cl.host.readUserFile(setting.file)) ?? "")
                const inFile = setting.path.reduce((inner, key) => inner?.[key], value)
                const [mistake] = error ? [error] : inFile === undefined ? [] : clean(inFile, setting, setting.title ?? setting.key).mistakes
                // What does not fit the fields would be lost or broken by a change here.
                return { ...setting, value: inFile ?? setting.default, modified: false, ...(mistake && !setting.isReadOnly ? { isReadOnly: true, mistake: `Correct this in the file first. ${mistake}` } : {}) }
            })
    }
    const fileNames = () => [...Object.values(FILES), ...new Set(cl.getPlugins().flatMap(({ files }) => Object.values(files)).filter(({ isReadOnly }) => !isReadOnly).map(({ file }) => file))]

    // The texts of the files that the page was drawn from, and whether a change wrote one.
    let drawnFrom = {}
    let saved = false
    const textsNow = () => ({ ...Object.fromEntries(fileNames().map((file) => [file, cl.host.readUserFile(file)])), "settings.json of the default profile": cl.host.readUserFile(FILES.settings, "") })

    // A change starts from what the page shows, so it waits until the page shows the file as it is.
    function checkCurrent() {
        const now = textsNow()
        const other = Object.keys(now).find((file) => now[file] !== drawnFrom[file])
        if (other) throw new Error(`${other} has just changed and is read again. Try once more`)
    }

    // What the launcher left out of a list or an object as wrong is not on the page; saving would lose it.
    function checkWhole(path, name, declared) {
        const inFile = path.reduce((inner, key) => inner?.[key], readFile("settings", path[0]).value)
        const [mistake] = typeof inFile === "object" && inFile !== null ? clean(inFile, declared, name).mistakes : []
        if (mistake) throw new Error(`Correct this in settings.json first. ${mistake}`)
    }

    // Changes one value in a file as it is on the disk now. A mistake in it is the person's to solve.
    const write = (file, path, value) => writeTo(profileFor(file, path[0]), file, path, value)
    function writeTo(profile, file, path, value) {
        const name = FILES[file] ?? file
        const before = cl.host.readUserFile(name, profile)
        const { text, error } = jsoncedit.set(before, path, value)
        if (error) throw new Error(`${name} was not changed: ${error}`)
        if (text === (before ?? "")) return
        saved = true
        if (cl.host.writeUserFile(name, text, profile) === false) throw new Error(`${name} could not be written`)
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
        return [
            ...cl.getKeybindings().filter(is).map((entry) => ({ key: entry.chord, global: entry.global, when: entry.when, own: entry.source === FILES.keybindings })),
            ...removedKeys().filter(is).map((entry) => ({ key: entry.chord, global: entry.global, when: entry.when, own: false, removed: true })),
        ]
    }

    // The keys of plugins that the person's file takes away.
    const removedKeys = () => cl.getRemovedKeybindings().filter((entry) => entry.by === FILES.keybindings && entry.source !== FILES.keybindings)

    /** @type {Map<string, any>} The icons of what a plugin lists, such as the apps, by source and id */
    const thingIcons = new Map()

    // The row whose key the person wants to set, shown until another one is.
    /** @type {{ what: any, label: string } | null} */
    let target = null
    // Where the window opens, told to the page once: the row of a command or list, and its page when that is not the keys.
    /** @type {{ what?: any, page?: string } | null} */
    let opening = null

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
        // A key without a list opens the one of this setting, whichever it is.
        const start = pickers.find((picker) => picker.name === cl.setting("quickOpen.defaultPicker"))
        const startRow = { what: { command: "quickOpen" }, plugin: start?.plugin, label: `Default Picker: ${start?.title ?? start?.name ?? ""}`, note: "quickOpen" }
        const isStart = (entry) => entry.command === "quickOpen" && entry.args === undefined
        const bound = [...cl.getKeybindings(), ...removedKeys()].map((entry) => {
            const picker = pickers.find((each) => opens(each, entry))
            return { ...(isStart(entry) ? startRow : picker ? listRow(picker) : commandRow(entry.command, entry.args)), key: entry.chord, global: entry.global, when: entry.when, own: entry.source === FILES.keybindings, removed: "by" in entry, source: entry.source.replace(/^plugin /, "") }
        })
        const rows = [...(start ? entryKeys().map((key) => ({ ...startRow, ...key, source: "init.js" })) : []), ...bound]
        const taken = new Set(rows.map((row) => JSON.stringify(row.what)))
        const byLabel = (a, b) => a.label.localeCompare(b.label)
        const wanted = target && !target.what.name ? [{ ...commandRow(target.what.command, target.what.args), label: target.label }] : []
        for (const row of rows) if (wanted.length && JSON.stringify(row.what) === JSON.stringify(target?.what)) row.label = wanted[0].label
        const named = wanted.filter((row) => row.what.args)
        const free = [...named, ...pickers.map(listRow), ...commands.map((command) => commandRow(command.id))].filter((row) => !taken.has(JSON.stringify(row.what)))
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

    // Whether each secret is there; the secret itself never comes here.
    function withSecrets(settings) {
        if (!settings.some((setting) => setting.secret)) return settings
        const kept = cl.host.secrets.keys()
        return settings.map((setting) => setting.secret ? { ...setting, isSet: kept.includes(setting.key) } : setting)
    }

    // Not through the commands: those of a plugin that is off are not there.
    async function changeSecret({ do: action, key }) {
        const setting = cl.getConfiguration().find((entry) => entry.key === key && entry.secret)
        if (!setting) throw new Error(`There is no secret setting "${key}"`)
        if (action === "deleteSecret") { cl.host.secrets.delete(key); return }
        const [owner, name] = [key.slice(0, key.indexOf(".")), key.slice(key.indexOf(".") + 1)]
        const by = cl.getPlugins().find((each) => each.name === owner)?.displayName ?? owner
        await cl.host.secrets.ask(key, `${by}: ${words(name)}`, setting.description)
    }

    function state() {
        drawnFrom = textsNow()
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
            .map(([name, change]) => ({ name, title: typeof change.title === "string" ? change.title : declaredBy(name)?.pickers.find((picker) => picker.name === name).title ?? name, description: declaredBy(name)?.pickers.find((picker) => picker.name === name).description ?? "", enabled: false, values: { enabled: false }, changed: Object.keys(change) }))
        // A submenu of a panel is named after it (`lib/panel.js`), so it belongs on the panel's page.
        // The lists of a plugin that is switched off are gone with it, also those the person changed.
        const isThere = ({ name }) => { const plugin = declaredBy(name)?.name; return !plugin || cl.setting(`${plugin}.enabled`) !== false }
        const all = [...lists, ...off].filter(isThere)
        const parentOf = (entry) => entry.panel ? undefined : all.filter((each) => entry.name.startsWith(`${each.name}.`)).sort((a, b) => a.name.length - b.name.length)[0]?.name
        const asked = opening
        opening = null
        return {
            open: asked?.what, page: asked?.page, version: cl.host.version ?? "", profile: cl.host.profiles?.current() ?? "", contextKeys: cl.getContextKeys(),
            lists: all.map((entry) => ({ ...entry, written: changes[entry.name] ?? {}, parent: parentOf(entry), plugin: declaredBy(entry.name)?.name })),
            sources: sources.map((source) => ({ name: source.name, label: labelOf(source), list: source.mode === "list" })).sort((a, b) => a.label.localeCompare(b.label)),
            fields: Object.fromEntries(fields.map((field) => [field, listSchema()[field]])),
            plugins: cl.getPlugins(),
            pictures: cl.getPresenters().filter((presenter) => presenter.picture).map(({ name, plugin, isActive }) => ({ name, plugin, isActive })),
            // One without a title is run by other plugins, and is known by its id.
            commands: cl.getCommands().map((command) => ({
                id: command.id, plugin: command.plugin, title: command.title?.replace("${query}", "…"), label: command.title ? titleOf(command) : command.id, icon: Boolean(command.icon), keys: keysFor({ command: command.id }),
            })).sort((a, b) => a.label.localeCompare(b.label)),
            keybindings: keyTable(),
            settings: [...withSecrets(cl.getConfiguration().filter(({ key }) => key !== "pickers").map((setting) => setting.enumPicture ? { ...setting, hasPictures: true } : setting)), ...fileSettings()],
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
            // It may open the list by its name already, beside a shipped key that types the prefix.
            if (cl.getKeybindings().some((each) => each.chord === entry.chord && each.when === entry.when && each.args?.picker === picker.name)) continue
            if (own >= 0) write("keybindings", [own, "args"], { picker: picker.name })
            else write("keybindings", [-1], { key: entry.chord, command: "quickOpen", args: { picker: picker.name }, ...(entry.when ? { when: entry.when } : {}), ...(entry.global ? { global: true } : {}) })
        }
    }

    const changes = {
        /** A setting, or one property of it; without a value it goes back to its default. */
        set({ key, property, value }) {
            const own = fileSettings().find((entry) => entry.key === key)
            if (own) {
                if (own.isReadOnly) throw new Error(own.mistake ?? `${own.file} is not changed here`)
                check(own.title ?? key, own, value)
                write(own.file, own.path, value)
                return
            }
            const setting = cl.getConfiguration().find((entry) => entry.key === key)
            const declared = property === undefined ? setting : Object.hasOwn(setting?.properties ?? {}, property) ? setting?.properties?.[property] : undefined
            const name = property === undefined ? key : `${key}.${property}`
            if (!declared) throw new Error(`There is no setting "${name}"`)
            if (value !== null) {
                check(name, declared, value)
                checkWhole(property === undefined ? [key] : [key, property], name, declared)
            }
            // As in VS Code, the value of the active profile becomes the one of all.
            const added = key === FOR_ALL ? list(value).filter((each) => !list(cl.setting(FOR_ALL)).includes(each)) : []
            const mine = readFile("settings").value ?? {}
            write("settings", property === undefined ? [key] : [key, property], value ?? undefined)
            for (const each of added) if (Object.hasOwn(mine, each)) writeTo("", "settings", [each], mine[each])
        },
        /** One field of a list; without a value it is as shipped again. */
        list({ name, field, value: given }) {
            const value = field === "prefix" && typeof given === "string" ? spaced(given) : given
            const declared = Object.hasOwn(listSchema(), field) ? listSchema()[field] : undefined
            if (!declared || (NOT_A_FIELD.includes(field) && value !== null)) throw new Error(`"${field}" cannot be changed here`)
            if (value !== null) {
                check(field, declared, value)
                checkWhole(["pickers", name, field], field, declared)
            }
            if (!Object.hasOwn(writtenPickers(), name)) pickerOf(name)
            const picker = field === "prefix" ? pickerOf(name) : null
            // Without a value the list has its shipped prefix again.
            if (picker) checkPrefix(name, value ?? cl.getPlugins().flatMap((each) => each.pickers).find((each) => each.name === name)?.prefix)
            write("settings", ["pickers", name, field], value ?? undefined)
            if (picker) keepKeys(picker)
        },
        /** Switches a source, a command or a list on or off in one list; only what is off is written. */
        show({ name, element, value }) {
            const picker = pickerOf(name)
            for (const field of ["without", "sections"]) checkWhole(["pickers", name, field], field, listSchema()[field])
            const left = list(picker.without).filter((each) => each !== element)
            if (!value) left.push(element)
            write("settings", ["pickers", name, "without"], left.length ? left : undefined)
            const sections = list(writtenPickers()[name]?.sections)
            if (!value && sections.some((section) => section?.source === element)) write("settings", ["pickers", name, "sections"], sections.filter((section) => section?.source !== element))
        },
        /** Back to the shipped list; a list of the person's own goes. */
        reset({ name }) { write("settings", ["pickers", name], undefined) },
        create({ title, prefix: given, sources }) {
            const prefix = typeof given === "string" ? spaced(given) : given
            if (typeof title !== "string" || title.trim() === "") throw new Error("A list needs a title")
            if (prefix) check("prefix", listSchema().prefix, prefix)
            check("sources", listSchema().sources, list(sources))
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
            if (taken) throw new Error(`${chord} already runs ${keyTable().find((row) => row.key === chord && !row.when && !row.removed)?.label ?? taken.command}`)
            write("keybindings", [-1], { key: chord, ...entry, ...(global || isSequence(chord) ? { global: true } : {}) })
        },
        /** Takes the person's own entry out, or switches a shipped one off, as VS Code does. */
        removeKey({ key, when, ...what }) {
            const { entry: { command }, is } = targetOf(what)
            const found = keysFor(what).find((entry) => entry.key === key && !entry.removed && entry.when === when)
            if (!found) throw new Error(`${key} does not run this`)
            if (!found.own) {
                write("keybindings", [-1], { key, command: `-${command}` })
                return
            }
            const { value } = readFile("keybindings")
            const index = list(value).findLastIndex((entry) => entry && is(entry) && normalizeKey(entry.key) === key && entry.when === when)
            write("keybindings", [index], undefined)
        },
        /** Whether a key of the person's own works everywhere, or only while the launcher is open. */
        scopeKey({ key, when, global, ...what }) {
            const { is } = targetOf(what)
            const index = list(readFile("keybindings").value).findLastIndex((entry) => entry && is(entry) && normalizeKey(entry.key) === key && entry.when === when)
            if (index < 0) throw new Error(`${key} is not set in keybindings.json`)
            if (!global && isSequence(key)) throw new Error("Several keys in a row work everywhere only")
            write("keybindings", [index, "global"], global ? true : undefined)
        },
        /** Takes out what switches a shipped key off. */
        restoreKey({ key, ...what }) {
            const { entry: { command } } = targetOf(what)
            const index = list(readFile("keybindings").value).findLastIndex((entry) => entry?.command === `-${command}` && (entry.key === undefined || normalizeKey(entry.key) === key))
            if (index < 0) throw new Error(`${key} was not removed`)
            write("keybindings", [index], undefined)
        },
        // The page names a link; only an address that a plugin declares is opened.
        /** The settings of a preset, all at once. What is the default is taken out of the file. */
        preset({ plugin: name, title }) {
            const preset = cl.getPlugins().find((each) => each.name === name)?.presets.find((each) => each.title === title)
            if (!preset) throw new Error(`there is no preset "${title}"`)
            for (const [key, value] of Object.entries(preset.settings)) {
                const same = JSON.stringify(cl.getConfiguration().find((entry) => entry.key === key)?.default) === JSON.stringify(value)
                changes.set({ key, property: undefined, value: same ? null : value })
            }
        },
        open({ plugin: name, link }) {
            const url = cl.getPlugins().find((each) => each.name === name)?.links[link]
            if (!url) throw new Error(`there is no link "${link}"`)
            return cl.executeCommand("system.open", { target: url })
        },
        edit({ file, key }) {
            const own = fileSettings().find((entry) => entry.key === key)
            if (own) return cl.host.open(own.isReadOnly && !own.mistake ? cl.host.expand(own.file) : cl.host.userPath(own.file), { text: true })
            return cl.executeCommand(file === "keybindings" ? "workbench.openKeybindings" : "workbench.openSettings")
        },
        // A link in the comment of a plugin. Only one that is there, and only to the web.
        openInText({ plugin: name, url }) {
            if (!/^https?:\/\//.test(url) || !cl.getPluginSource(name).includes(`](${url})`)) throw new Error(`there is no link to "${url}"`)
            return cl.executeCommand("system.open", { target: url })
        },
    }

    /**
     * Answers one message of the page: `{ state }`, `{ icons }`, `{ done }`, `{ error }`, or a promise of `{ elements }` or `{ things }`.
     * @param {string} text JSON, since an object loses the order of its fields on the way here
     */
    function handle(text) {
        try {
            const message = JSON.parse(text)
            if (message?.do === "state") return { state: JSON.stringify(state()) }
            if (["setSecret", "deleteSecret"].includes(message?.do)) return changeSecret(message).then(() => ({ done: true, saved: false }), (error) => ({ error: error.message }))
            if (message?.do === "elements") {
                return cl.getRows(message.source).then((rows) => ({ elements: JSON.stringify(elementsOf(rows)) }), (error) => ({ error: error.message }))
            }
            if (message?.do === "things") {
                return cl.getRows(message.source).then((rows) => {
                    const things = list(rows).map((row) => ({ what: whatRuns(cl, row), label: row.label, icon: `${message.source}:${row.id}` }))
                    for (const row of list(rows)) thingIcons.set(`${message.source}:${row.id}`, row.icon)
                    return { things: JSON.stringify(things.filter(({ what }) => what)) }
                }, (error) => ({ error: error.message }))
            }
            if (message?.do === "text") {
                const sections = sectionsOf(cl.getPluginSource(message.plugin))
                return { text: JSON.stringify({ setup: supported(sections, "setup"), changelog: supported(sections, "changelog") }) }
            }
            if (message?.do === "picture") return { picture: cl.getPresenters().find(({ name }) => name === message.presenter)?.picture?.(message.appearance) ?? null }
            if (message?.do === "choice") {
                const { enum: choices = [], enumPicture } = cl.getConfiguration().find(({ key }) => key === message.key) ?? {}
                return { picture: choices.includes(message.choice) ? enumPicture?.(message.choice, message.appearance) ?? null : null }
            }
            if (message?.do === "icons") {
                const things = list(message.ids).filter((id) => thingIcons.get(id)).map((id) => [id, cl.host.iconUrl(thingIcons.get(id))])
                const icons = cl.getCommands().filter((command) => command.icon && list(message.ids).includes(command.id)).map((command) => [command.id, cl.host.iconUrl(command.icon)])
                return { icons: JSON.stringify(Object.fromEntries([...things, ...icons].filter(([, icon]) => icon))) }
            }
            if (!Object.hasOwn(changes, message?.do)) throw new Error("The page asked for something unknown")
            if (!["open", "edit"].includes(message.do)) checkCurrent()
            saved = false
            const result = /** @type {any} */ (changes)[message.do](message)
            // At once, as macOS takes its time to say that a file changed. The page gets its answer first.
            if (saved) cl.host.after?.(0, () => { cl.host.restart?.() })
            return { done: true, saved, name: result?.name ?? null }
        } catch (error) {
            return { error: error.message }
        }
    }

    // The command that a command's row stands for. One without a title has no row in the window.
    function commandOf(row) {
        if (row?.kind !== "command") return undefined
        const what = /** @type {any} */ (whatRuns(cl, row))
        return cl.getCommands().find((each) => each.id === what?.command && each.title)
    }

    // A plugin has a page when it has a setting, which its switch is too.
    const pageOf = (name) => name && cl.getConfiguration().some((setting) => setting.key.startsWith(`${name}.`)) && cl.getPlugins().some((each) => each.name === name) ? `set:${name}` : undefined

    // The page of the plugin that brings the command or the list of a row.
    function pluginPageOf(row) {
        if (!["command", "picker"].includes(row?.kind)) return undefined
        const what = /** @type {any} */ (whatRuns(cl, row))
        return pageOf(what?.name ? cl.getPickers().find((each) => each.name === what.name)?.plugin : commandOf(row)?.plugin)
    }

    function open() {
        const isOpen = Boolean(cl.host.settingsWindow.open())
        if (!isOpen) cl.alert("The settings window needs macOS 26 or later")
        return isOpen
    }

    // The settings are known only after every plugin has loaded.
    cl.host.after?.(0, () => {
        if (disposed) return
        cl.host.settingsWindow.connect(handle)
        cl.host.hammerspoon?.onRelaunch?.(() => { cl.executeCommand("settingswindow.open") })
    })

    return {
        name: "settingswindow", displayName: "Settings Window", version: "0.6.0",
        description: "A window with every setting, list and key. It writes your changes to your files, such as settings.json. Its page About leads to the Changelog, to GitHub and to the Documentation.",
        categories: ["The Launcher"],
        needed: true,
        links: {
            Changelog: "https://github.com/saemeon/CommandLayer.spoon2/releases",
            GitHub: "https://github.com/saemeon/CommandLayer.spoon2",
            Documentation: "https://saemeon.github.io/CommandLayer.spoon2/",
        },
        commands: [{
            id: "settingswindow.open", title: "Open Settings", category: "Preferences", icon: { symbol: "gearshape" },
            run: ({ page }) => {
                if (page) opening = { page }
                return open()
            },
        }, {
            id: "settingswindow.setKeybinding", title: "Set Keybinding…", description: "Opens the settings window at the keys of the row.", category: "Preferences", icon: { symbol: "keyboard" }, palette: false,
            args: { row: { when: "canHaveKeybinding" } },
            run: ({ row }) => {
                target = { what: whatRuns(cl, row), label: row.label }
                opening = { what: target.what }
                open()
            },
        }, {
            id: "settingswindow.configureCommand", title: "Configure Command", category: "Preferences", icon: { symbol: "gearshape" }, palette: false,
            args: { row: { when: "canConfigureCommand" } },
            run: ({ row }) => {
                const command = commandOf(row)
                if (!command) { cl.alert("This row is no command"); return }
                opening = { what: { command: command.id }, page: pageOf(command.plugin) }
                open()
            },
        }, {
            id: "settingswindow.configurePlugin", title: "Configure Extension", category: "Preferences", icon: { symbol: "puzzlepiece.extension" }, palette: false,
            args: { row: { when: "canConfigurePlugin" } },
            run: ({ row }) => {
                const page = pluginPageOf(row)
                if (!page) { cl.alert("This row has no extension with a page"); return }
                opening = { page }
                open()
            },
        }, {
            // For a plugin with a switch of its own, so that this one stays the only writer. True once it is written.
            id: "settingswindow.set", run: ({ key, value }) => { changes.set({ key, property: undefined, value }); return true },
        }],
        context: {
            canHaveKeybinding: { item: true, get: (ctx, item) => whatRuns(cl, item) !== null },
            canConfigureCommand: { item: true, get: (ctx, item) => commandOf(item) !== undefined },
            canConfigurePlugin: { item: true, get: (ctx, item) => pluginPageOf(item) !== undefined },
        },
        dispose() {
            disposed = true
            cl.host.settingsWindow?.disconnect(handle)
            cl.host.hammerspoon?.onRelaunch?.(null)
        },
    }
}

module.exports = Object.assign(plugin, { nameFor })
