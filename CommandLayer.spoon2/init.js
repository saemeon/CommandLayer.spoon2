/**
 * A keyboard launcher shaped like VS Code's command palette.
 *
 * The [documentation](https://saemeon.github.io/CommandLayer.spoon2/) says how to use, configure and extend it.
 *
 * @example
 * hs.spoons.use("CommandLayer", {
 *     start: true,
 * })
 */

// Loaded through a variable, so the template's build does not follow the files: it would
// write a .d.ts beside each, and TypeScript then reads that file in place of the code.
const requireFile = require
const kernelModule = requireFile("./core/kernel.js")
const hostModule = requireFile("./host/index.js")

/** @type {any} The kernel, while the launcher runs */
let kernel = null
/** @type {any} The host, while the launcher runs */
let host = null
/** @type {HSHotkey[]} Chords that work everywhere */
let globalKeys = []
/** @type {HSHotkey[]} Chords that work while the launcher is open */
let openKeys = []
/** @type {Map<string, HSHotkey>} Arrow keys, by chord */
const listKeys = new Map()
/** @type {{ stop: () => void } | null} What watches for a modifier that is a key by itself */
let taps = null
/** @type {string[]} Keys that the search field has too, such as space */
let sharedKeys = []
/** @type {{ stop: () => void } | null} What watches for them while the launcher is open */
let fieldKeys = null
/** @type {HSPathWatcher | null} */
let watcher = null
/** @type {HSTimer | null} */
let settle = null
// What the files said when they were last read, so a save that changes nothing loads nothing.
// The file with what was used that the kernel has now.
let historyName = ""
let lastRead = ""
// The key that `hotkeys` gave the action `enter`, as `cmd+space`. The default key is left out then.
let entryKey = ""
// The Spoons that were loaded when the launcher last read them.
let lastSpoons = ""
/** @type {any[]} The plugins that are not shipped, and whether they are left out until the next Reload */
let ownFactories = []
let isWithoutOwn = false

const spoon = module.exports = {
    /**
     * The folder with your `settings.json`, `keybindings.json` and `plugins/`.
     * @type {string}
     */
    userDir: "~/.config/Hammerspoon2/commandlayer",

    /**
     * Plugins of your own that are written in your `init.js` instead of a file in `plugins/`:
     * each one an object, or a function that gets `cl` and returns it.
     * @type {any[]}
     */
    plugins: [],

    bindings: {
        /** Opens the launcher, or closes it when it is open. */
        enter: { pressed: () => enter(), message: "Open the launcher" },
    },

    /**
     * Suggested hotkeys for the actions, which `hotkeys: "default"` binds.
     * @satisfies {Record<string, HSSpoonHotkey>}
     */
    defaultHotkeys: {
        enter: [["alt"], "space"],
    },

    init, start, stop, shutdown, enter, isOpen, executeCommand,
}

/**
 * Called by Hammerspoon 2 once the Spoon is loaded. You do not call it yourself.
 */
function init() {
    // Hammerspoon binds the hotkeys and tells the Spoon nothing of them, so the key is noted on the way.
    const self = /** @type {any} */ (spoon)
    const bindHotkeys = self.bindHotkeys
    self.bindHotkeys = (mapping) => {
        const result = bindHotkeys(mapping)
        if ("enter" in mapping) {
            const [mods, key] = Array.isArray(mapping.enter) ? mapping.enter : [mapping.enter?.mods, mapping.enter?.key]
            entryKey = key === undefined ? "" : [...mods, key].join("+")
        }
        return result
    }
}

/**
 * Opens the launcher, or closes it when it is open.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
function enter() {
    if (!kernel) return spoon
    if (kernel.isOpen()) kernel.hide()
    else {
        // One that was still being downloaded when the config had run.
        loadLateSpoons()
        kernel.enter()
    }
    return spoon
}

/**
 * Whether the launcher is on screen.
 * @returns {boolean} `true` while a picker is open
 */
function isOpen() {
    return kernel ? kernel.isOpen() : false
}

/**
 * Runs a command by id. Arguments that are missing are asked for in the launcher.
 * @param {string} id The command's id, such as `apps.open`
 * @param {Record<string, any>} [args] The command's arguments
 * @returns {Promise<any>} What the command returned
 */
function executeCommand(id, args) {
    if (!kernel) return Promise.resolve(undefined)
    return kernel.executeCommand(id, args)
}

/**
 * Starts the launcher: loads the plugins, reads your files and binds the keys of
 * `keybindings.json`. Does nothing if it is already running.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
function start() {
    if (kernel) return spoon
    host = hostModule.create(spoon)
    host.onOpenChange = (open) => {
        for (const key of openKeys) {
            if (open) key.enable()
            else key.disable()
        }
        // No other app may be left without its arrow keys.
        if (!open) for (const key of listKeys.values()) key.disable()
        fieldKeys?.stop()
        fieldKeys = open && sharedKeys.length ? host.watchFieldKeys(sharedKeys, kernel.pressInField) : null
    }
    host.onListKeys = (chords) => {
        for (const [chord, key] of listKeys) {
            if (!chords.includes(chord)) key.disable()
            else if (!key.isEnabled()) key.enable()
        }
    }
    historyName = host.userName("state.json")
    kernel = kernelModule.create(host, { state: readState() })
    // Without a word on the person's own plugins, as after a change in the settings window, they stay as they are.
    host.restart = (withoutOwn = isWithoutOwn) => {
        isWithoutOwn = withoutOwn
        const problems = load()
        // What names a command or a setting of theirs is a mistake now, which says nothing.
        if (isWithoutOwn) host.alert("Command Layer: your own extensions are off. Reload brings them back")
        else show(problems)
    }
    // A profile whose folder went away must not write over the history of another one.
    const saveState = host.saveState
    host.saveState = (state) => { if (host.userName("state.json") === historyName) saveState?.(state) }
    host.entryKeys = () => entryKey ? [entryKey] : []
    isWithoutOwn = false
    for (const factory of pluginFactories()) kernel.use(factory)
    const problems = load()
    watch()
    // A Spoon that `init.js` loads after this one may bring what a setting names, so mistakes wait.
    hs.timer.doAfter(0, () => { if (kernel && !loadLateSpoons()) show(problems) })
    return spoon
}

// Loads again when other Spoons are there than at the last load, and says whether it did.
function loadLateSpoons() {
    if (loadedSpoons() === lastSpoons) return false
    show(load())
    return true
}

const loadedSpoons = () => Object.keys(hs.spoons).sort().join(" ")

/**
 * Stops the launcher and gives its keys back. Does nothing if it is not running.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
function stop() {
    if (!kernel) return spoon
    watcher?.stop()
    watcher?.destroy()
    watcher = null
    settle?.stop()
    settle = null
    kernel.stop()
    unbind()
    kernel = null
    host = null
    lastRead = ""
    return spoon
}

/**
 * Called by Hammerspoon 2 when your config is reloaded or it quits. Nothing outlasts the
 * config: the keys, the watcher and the tasks end with it.
 * @param {string} reason `"reload"` or `"quit"`
 */
function shutdown(reason) {
    kernel?.hide()
}

// The picks the launcher saved, or nothing.
function readState() {
    try {
        return JSON.parse(host.readUserFile("state.json") ?? "null")
    } catch {
        return null
    }
}

// The shipped plugins, then the person's own: each is one file that exports a function. Last,
// those that `init.js` gives.
function pluginFactories() {
    const factories = []
    let shipped = 0
    const folders = [`${__dirname}/plugins`, `${host.userDir()}/plugins`]
    for (const folder of folders) {
        shipped = factories.length
        for (const name of host.fs.list(folder).filter((file) => file.endsWith(".js")).sort()) {
            try {
                const factory = requireFile(`${folder}/${name}`)
                if (typeof factory !== "function") throw new Error("it must export a function")
                factory.readSource = () => host.fs.read(`${folder}/${name}`)
                factories.push(factory)
            } catch (error) {
                factories.push(() => { throw new Error(`${name}: ${error.message}`) })
            }
        }
    }
    const given = /** @type {any[]} */ ([]).concat(spoon.plugins ?? [])
    for (const plugin of given) factories.push(typeof plugin === "function" ? plugin : () => plugin)
    ownFactories = factories.slice(shipped)
    return factories
}

// Reads the files, loads every plugin from nothing and binds the keys. Returns the mistakes.
function load() {
    // First, so a save while the files are read loads them once more.
    lastRead = host.userFiles()
    const settings = host.readUserFile("settings.json")
    // Another profile can have another history.
    const history = host.userName("state.json")
    const state = history === historyName ? undefined : readState() ?? {}
    historyName = history
    // A profile with settings of its own takes some from the default one.
    const isOfProfile = host.userName("settings.json") !== "settings.json"
    const defaultSettings = isOfProfile ? host.readUserFile("settings.json", "") : undefined
    const keybindings = host.readUserFile("keybindings.json")
    lastSpoons = loadedSpoons()
    const problems = kernel.start({ state, settings, defaultSettings, keybindings, without: isWithoutOwn ? ownFactories : [], plugins: isWithoutOwn ? [] : host.spoons.withPlugin().map(({ plugin }) => plugin) })
    bind()
    const schema = JSON.stringify(kernel.settingsSchema(), null, 2)
    // Beside the file that it is for, as that names it. Always in the person's folder too: without it there, this is the first start.
    const beside = (file, name) => host.userName(file).replace(/[^/]+$/, name)
    for (const name of new Set(["settings.schema.json", beside("settings.json", "settings.schema.json")])) if (host.readUserFile(name) !== schema) host.writeUserFile(name, schema)
    // For an editor, and only beside a file that there is.
    for (const { file, name: schemaName, schema: made } of kernel.fileSchemas()) {
        const name = beside(file, schemaName)
        const text = JSON.stringify(made, null, 2)
        if (host.readUserFile(file) !== null && host.readUserFile(name) !== text) host.writeUserFile(name, text)
    }
    // After the plugins had their first turn, as some look at their files then.
    hs.timer.doAfter(0, writeStatus)
    return problems
}

// What a program can read to see whether a change worked: an agent does not see the screen. It has names and
// mistakes, and nothing of what the person typed into the launcher.
function writeStatus() {
    if (!kernel) return
    const all = kernel.getPlugins()
    const versions = (enabled) => Object.fromEntries(all.filter((plugin) => plugin.enabled === enabled).map(({ name, version }) => [name, version]))
    const status = {
        loadedAt: new Date().toISOString(), version: host.version, problems: kernel.getProblems(),
        files: ["settings.json", "keybindings.json", "tasks.json"].map((name) => host.userName(name)),
        plugins: { on: versions(true), off: versions(false) },
    }
    host.writeUserFile("status.json", `${JSON.stringify(status, null, 2)}\n`)
}

function show(problems) {
    if (problems.length) {
        const lines = problems.slice(0, 6).map((problem) => `${problem.source}: ${problem.message}`)
        if (problems.length > 6) lines.push(`and ${problems.length - 6} more`)
        host.alert(`Command Layer: ${problems.length === 1 ? "1 problem" : `${problems.length} problems`}\n${lines.join("\n")}`, 8)
        for (const problem of problems) host.log("error", `${problem.source}: ${problem.message}`)
    }
}

function unbind() {
    for (const key of [...globalKeys, ...openKeys, ...listKeys.values()]) {
        key.disable()
        key.destroy()
    }
    globalKeys = []
    openKeys = []
    listKeys.clear()
    taps?.stop()
    taps = null
    fieldKeys?.stop()
    fieldKeys = null
}

// What hs.hotkey calls these keys.
const HOTKEY_NAMES = { enter: "return", backspace: "delete" }

// A chord in the kernel's spelling, as hs.hotkey takes it.
function hotkeyOf(chord, pressed, released = null) {
    const parts = chord === "+" ? ["+"] : chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+")
    const key = parts.pop()
    return hs.hotkey.create(parts, HOTKEY_NAMES[key] ?? key, pressed, released)
}

function bind() {
    unbind()
    const chords = kernel.chords()
    sharedKeys = chords.field
    for (const chord of chords.global) {
        const key = hotkeyOf(chord, () => {
            kernel.press(chord)
        }, () => { kernel.release(chord) })
        if (key?.enable()) globalKeys.push(key)
        else host.alert(`Command Layer: the key ${chord} could not be bound`)
    }
    // Escape is the launcher's own while it is open, so a dismissal the chooser reports
    // after it is known to be a click on another app.
    for (const chord of new Set([...chords.open, "escape"])) {
        if (chords.global.includes(chord)) continue
        const key = hotkeyOf(chord, chord === "escape" ? () => kernel.escape() : () => { kernel.press(chord) })
        // An arrow key is the list's own, but when the kernel says that it takes it.
        if (key && ["up", "down"].includes(chord)) listKeys.set(chord, key)
        else if (key) openKeys.push(key)
        else host.alert(`Command Layer: the key ${chord} could not be bound`)
    }
    if (!chords.taps.length) return
    // It is known once the modifier is let go, so its command hears that at once.
    taps = host.watchTaps(chords.taps, (tap) => {
        kernel.press(tap)
        kernel.release(tap)
    })
    if (!taps) host.alert(`Command Layer: ${chords.taps.join(", ")} cannot work. macOS has to let Hammerspoon control other apps first: pick "Welcome" in the launcher`)
}

// Loads again when a JSON file of the person says something new.
function watch() {
    const dir = host.userDir()
    if (!hs.fs.isDirectory(dir)) hs.fs.mkdir(dir)
    watcher = hs.fs.createPathWatcher(dir)
    watcher.setCallback(() => {
        settle?.stop()
        settle = hs.timer.doAfter(0.3, () => {
            if (host.userFiles() !== lastRead) show(load())
        })
    })
    watcher.start()
}
