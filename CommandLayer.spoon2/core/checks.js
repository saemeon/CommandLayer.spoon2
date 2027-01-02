// What is wrong in the files of a person and between plugins, looked for once everything is loaded, and why a key
// does nothing now.

"use strict"

const when = require("./when.js")
const schema = require("./schema.js")
const settingsFile = require("./settings.js")
const { ENTRY_FIELDS, owns } = require("./declaration.js")

const isThenable = (value) => value !== null && typeof value === "object" && typeof value.then === "function"

// What is wrong with conditions, which would otherwise show at the first use.
function checkRequires({ commands, contextKeys, staticContext, ownRequires, keybindings, ofPluginOff, conditionsOf, problem }) {
    for (const [key, { command, instant, get, plugin }] of contextKeys) {
        if (instant) {
            let value
            try { value = get({}) } catch { /* Logged when it is read for a command. */ }
            if (isThenable(value)) problem(`plugin ${plugin}`, `the context key "${key}" is instant, so its get must give the value and not a promise`)
        }
        if (command && !commands.has(command) && !ofPluginOff(command)) problem("context keys", `${key}: there is no command "${command}"`)
    }
    for (const id of ownRequires.keys()) if (!commands.has(id) && !ofPluginOff(id)) problem("settings.json", `"${id}.requires": there is no command "${id}"`)
    for (const id of ["quickOpen", "quickOpen.hide"]) if (ownRequires.has(id)) problem("settings.json", `"${id}.requires": opening and closing the launcher requires nothing`)
    // Without the launcher open a key does not wait, and what is not known does not hold.
    for (const { global, chord, source, when: clause } of keybindings) {
        for (const key of global && clause ? when.keys(clause) : []) if (contextKeys.get(key)?.plugin === "settings.json") problem(source, `${chord}: when: "${key}" takes a moment to check, and a global key cannot wait; name it in requires of the command`)
    }
    // The conditions of a command whose plugin is off are not looked at, as its keys are not known either.
    for (const [id, command] of commands) {
        const place = ownRequires.has(id) ? "settings.json" : `plugin ${command.plugin}`
        for (const clause of conditionsOf(command)) {
            const wrong = when.check(clause)
            if (wrong) problem(place, `${id}.requires: ${wrong}`)
            const target = when.target(clause)
            const setter = commands.get(contextKeys.get(target?.key ?? "")?.command)
            if (target?.value !== undefined && setter && !setter.args?.value) problem(place, `${id}.requires: ${clause}: the command "${setter.id}" has no argument "value"`)
            for (const key of when.keys(clause)) if (contextKeys.get(key)?.item) problem(place, `${id}.requires: "${key}" is about a row, not about the Mac`)
            for (const key of when.keys(clause)) if (!contextKeys.has(key) && !staticContext.has(key) && !key.startsWith("config.")) problem(place, `${id}.requires: there is no context key "${key}"`)
        }
    }
}

// What a condition can ask of the open launcher, beside the fields of a row: see `localsOf` of the kernel.
const OF_LAUNCHER = ["viewItem", "activePicker", "hasQuery", "hasPreviousInput", "isCompact", "isActions", "isSelecting", "hasCompletion"]

/**
 * The names in the condition of a global key that nothing has. With the launcher open a key can ask for the
 * fields of a row, which are not known here, so a condition on the launcher or a row is not looked at.
 */
function checkNames({ chord, when: clause, source }, { contextKeys, staticContext, declared, described, plugins, problem }) {
    const keys = when.keys(clause)
    if (keys.some((key) => OF_LAUNCHER.includes(key) || contextKeys.get(key)?.item)) return
    for (const key of keys) {
        if (contextKeys.has(key) || staticContext.has(key)) continue
        const setting = key.startsWith("config.") ? key.slice("config.".length) : null
        if (setting !== null && Object.hasOwn(declared, setting)) continue
        const off = described.find((each) => !plugins.has(each.name) && Object.hasOwn(each.context, key))
        problem(source, `${chord}: when: ${off ? `the plugin ${off.displayName}, with the context key "${key}", is off`
            : setting !== null ? `there is no setting "${setting}"${settingsFile.meant(setting, Object.keys(declared))}`
                : `there is no context key "${key}"${settingsFile.meant(key, [...contextKeys.keys(), ...staticContext.keys()])}`}`)
    }
}

/**
 * Reports the names that lead nowhere, the keys that take each other's place, and conditions that cannot hold.
 * @param {any} loaded What the kernel has loaded, with `problem` to report to
 */
function check(loaded) {
    const { commands, sources, pickers, presenters, plugins, described, declared, settings, written, keybindings, idle, userEntries, ofPluginOff, sourcesOf, entriesOf, textArgument, list, problem } = loaded
    for (const { chord, command, when: clause, source } of idle) {
        const id = command.slice(1)
        // The keys of a plugin that is off are not known.
        if (ofPluginOff(id)) continue
        const why = !commands.has(id) ? `there is no command "${id}"` : clause !== undefined ? `no key of "${id}" has the condition "${clause}"` : `"${id}" has no ${chord ? "such " : ""}key`
        problem(source, `${chord ? `${chord}: ` : ""}${why}, so nothing is removed`)
    }
    for (const entry of keybindings) {
        if (entry.global && entry.when) checkNames(entry, loaded)
        if (!commands.has(entry.command)) {
            const off = described.find((each) => !plugins.has(each.name) && owns(each.name, entry.command))
            problem(entry.source, `${entry.chord}: ${off ? `the plugin ${off.displayName}, with the command "${entry.command}", is off` : `there is no command "${entry.command}"`}`)
        }
        if (entry.command === "runCommands") for (const inner of list(entry.args?.commands)) {
            const id = inner?.command ?? inner
            if (!commands.has(id)) problem(entry.source, `${entry.chord}: there is no command "${id}"`)
            else if (commands.get(id).keyOnly) problem(entry.source, `${entry.chord}: "${id}" works only as a key, not as a step of runCommands`)
        }
        const shorter = keybindings.find((other) => other.global && !other.when && entry.chord.startsWith(`${other.chord} `))
        if (shorter) problem(entry.source, `${entry.chord}: ${shorter.chord} already runs ${shorter.command}`)
    }
    // A shipped command may belong to a plugin that is off; only what the person names is their mistake.
    for (const key of Object.keys(written)) {
        if (!Object.hasOwn(declared, key) || settings[`${key.split(".")[0]}.enabled`] === false) continue
        for (const message of schema.commandMistakes(key, written[key], declared[key], (id) => commands.has(id) || (key === "quickOpen.without" && ofPluginOff(id)))) problem("settings.json", message)
    }
    for (const id of settings["quickOpen.fallbacks"]) {
        if (commands.has(id) && !textArgument(commands.get(id))) problem("settings.json", `quickOpen.fallbacks: "${id}" takes no text`)
    }
    for (const key of settings[settingsFile.FOR_ALL]) if (!Object.hasOwn(declared, key)) problem("settings.json", `${settingsFile.FOR_ALL}: "${key}" is not a setting`)
    for (const keys of Object.keys(settings["quickOpen.keyGroups"])) {
        const chord = settingsFile.normalizeKey(keys)
        if (!chord?.includes(" ") || !keybindings.some((entry) => entry.chord.startsWith(`${chord} `))) {
            problem("settings.json", `quickOpen.keyGroups: no key goes on from "${keys}"`)
        }
    }
    const prefixes = new Map()
    for (const { name, id, prefix, title } of [...pickers.values(), ...commands.values()]) {
        if (!prefix) continue
        if (prefixes.has(prefix)) problem(name ? `picker ${name}` : `command ${id}`, `the prefix "${prefix}" already opens ${prefixes.get(prefix)}`)
        else prefixes.set(prefix, title ?? name ?? id)
    }
    for (const { chord, source } of userEntries) if (chord === "escape") problem(source, "escape: this is the launcher's own key, which goes back a step")
    for (const picker of pickers.values()) {
        for (const name of list(picker.sources)) {
            if (!sources.has(name)) problem(`picker ${picker.name}`, `there is no source "${name}"`)
        }
        for (const name of list(picker.without)) {
            // What belongs to a plugin or a list that is off is left out anyway.
            const off = settings.pickers?.[name]?.enabled === false || ofPluginOff(name)
            if (!off && !sources.has(name) && !commands.has(name) && !pickers.has(name)) problem(`picker ${picker.name}`, `without: there is no source, command or list "${name}"`)
        }
        // A shipped section may name what the person switched off or left out.
        for (const section of list(settings.pickers?.[picker.name]?.sections)) {
            if (!sourcesOf(picker).includes(section?.source)) problem(`picker ${picker.name}`, `sections: "${section?.source}" is not a source of this list`)
        }
        const clauses = [...entriesOf(picker), ...list(picker.sections)].map((entry) => entry?.when).filter(Boolean)
        for (const clause of clauses) {
            const wrong = when.check(clause)
            if (wrong) problem(`picker ${picker.name}`, `when: ${wrong}`)
        }
        const letters = new Map()
        for (const entry of entriesOf(picker)) {
            const letter = entry.mnemonic?.toString().toLowerCase()
            // Commands with a `when` may share a letter, as only one of them is there at a time.
            if (letter && !entry.when && !commands.get(entry.command)?.when) {
                const other = letters.get(letter)
                if (other) problem(`picker ${picker.name}`, `${other} and ${entry.picker ?? entry.command} have the same key "${letter}"`)
                letters.set(letter, entry.picker ?? entry.command)
            }
            const missing = entry.picker ? !pickers.has(entry.picker) && `there is no picker "${entry.picker}"`
                : !commands.has(entry.command) && `there is no command "${entry.command}"`
            // A shipped view may name what the person switched off; only their own list is their mistake.
            if (missing && settings.pickers?.[picker.name]?.commands) problem(`picker ${picker.name}`, missing)
            for (const key of Object.keys(entry)) if (!ENTRY_FIELDS.includes(key)) problem(`picker ${picker.name}`, `${entry.picker ?? entry.command}: there is no field "${key}"`)
        }
        // A shipped list may name a presenter that is off; it is a plain list then.
        if (settings.pickers?.[picker.name]?.presenter && !presenters.has(picker.presenter)) problem(`picker ${picker.name}`, `there is no presenter "${picker.presenter}"`)
    }
    checkRequires(loaded)
}

/**
 * The entries of a key, and of the sequences that begin with it, the one that counts first. `fails` are the conditions that do
 * not hold now, `by` the file that took the entry away, `depends` those on a row or the open list, which cannot be told here.
 * @param {string} chord
 * @param {settingsFile.Keybinding[]} entries Also those that were taken away
 * @param {{ contextKeys: Map<string, any>, staticContext: Map<string, any>, test: (key: string) => any, valueOf: (key: string) => Promise<any> }} context
 *   `valueOf` waits for a slow key, which `test` then knows
 */
function explain(chord, entries, { contextKeys, staticContext, test, valueOf }) {
    const isOfList = (name) => OF_LAUNCHER.includes(name) || contextKeys.get(name)?.item || !(contextKeys.has(name) || staticContext.has(name) || name.startsWith("config."))
    const found = entries.filter((entry) => entry.chord === chord || entry.chord.startsWith(`${chord} `)).reverse()
    return Promise.all(found.map(async (entry) => {
        const clauses = entry.when ? when.parts(entry.when) : []
        await Promise.all(clauses.flatMap(when.keys).map(valueOf))
        const depends = clauses.filter((clause) => when.keys(clause).some(isOfList))
        return { ...entry, depends, fails: clauses.filter((clause) => !depends.includes(clause) && !when.evaluate(clause, test)) }
    }))
}

module.exports = { check, explain, OF_LAUNCHER }
