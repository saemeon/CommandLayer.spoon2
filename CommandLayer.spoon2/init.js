/**
 * A keyboard launcher shaped like VS Code's command palette.
 *
 * Commands run by id, `when` clauses over context keys, `settings.json` and
 * `keybindings.json`, and pickers with prefixes. The launcher dispatches to tools that
 * exist: macOS, other Spoons and command line tools.
 *
 * Your files are in `userDir`: `settings.json`, `keybindings.json`, `sites/` and `plugins/`. The
 * launcher reads them, shows mistakes in one alert, and loads them again when you save.
 * A change to a plugin needs a reload of Hammerspoon.
 *
 * @example
 * hs.spoons.use("CommandLayer", {
 *     hotkeys: "default",
 *     start: true,
 * })
 *
 * // or, with your files in another folder:
 * hs.spoons.use("CommandLayer", {
 *     config: { userDir: "~/dotfiles/commandlayer" },
 *     hotkeys: { enter: [["cmd"], "space"] },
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
/** @type {HSPathWatcher | null} */
let watcher = null
/** @type {HSTimer | null} */
let settle = null
// What the files said when they were last read, so a save that changes nothing loads nothing.
let lastRead = ""
// The key that `hotkeys` gave the action `enter`, as `cmd+space`, for the settings window to show.
let entryKey = ""

const spoon = module.exports = {
    /**
     * The folder with your `settings.json`, `keybindings.json` and `plugins/`.
     * @type {string}
     */
    userDir: "~/.config/Hammerspoon2/commandlayer",

    /**
     * The launcher's width, as a share of the screen's width.
     * @type {number}
     */
    width: 0.4,

    /**
     * How many rows the launcher shows before it scrolls.
     * @type {number}
     */
    rows: 10,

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
 * Called by Hammerspoon 2 once the Spoon is loaded. Hammerspoon binds the hotkeys and tells the
 * Spoon nothing of them, so the key is noted on the way.
 */
function init() {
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
    else kernel.enter()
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
    }
    kernel = kernelModule.create(host, { state: readState() })
    host.restart = load
    host.entryKeys = () => entryKey ? [entryKey] : []
    for (const factory of pluginFactories()) kernel.use(factory)
    load()
    watch()
    return spoon
}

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

// The shipped plugins, then the person's own. Each is one file that exports a function.
function pluginFactories() {
    const factories = []
    const folders = [`${__dirname}/plugins`, `${host.userDir()}/plugins`]
    for (const folder of folders) {
        for (const name of host.fs.list(folder).filter((file) => file.endsWith(".js")).sort()) {
            try {
                const factory = requireFile(`${folder}/${name}`)
                if (typeof factory !== "function") throw new Error("it must export a function")
                factories.push(factory)
            } catch (error) {
                factories.push(() => { throw new Error(`${name}: ${error.message}`) })
            }
        }
    }
    return factories
}

// Reads the files, loads every plugin from nothing and binds the keys.
function load() {
    // First, so a save while the files are read loads them once more.
    lastRead = host.userFiles()
    const settings = host.readUserFile("settings.json")
    const keybindings = host.readUserFile("keybindings.json")
    const problems = kernel.start({ settings, keybindings })
    bind()
    const schema = JSON.stringify(kernel.settingsSchema(), null, 2)
    if (host.readUserFile("settings.schema.json") !== schema) host.writeUserFile("settings.schema.json", schema)
    if (problems.length) {
        const lines = problems.slice(0, 6).map((problem) => `${problem.source}: ${problem.message}`)
        if (problems.length > 6) lines.push(`and ${problems.length - 6} more`)
        host.alert(`Command Layer: ${problems.length === 1 ? "1 problem" : `${problems.length} problems`}\n${lines.join("\n")}`, 8)
        for (const problem of problems) host.log("error", `${problem.source}: ${problem.message}`)
    }
}

function unbind() {
    for (const key of [...globalKeys, ...openKeys]) {
        key.disable()
        key.destroy()
    }
    globalKeys = []
    openKeys = []
}

// A chord in the kernel's spelling, as hs.hotkey takes it.
function hotkeyOf(chord, pressed) {
    const parts = chord === "+" ? ["+"] : chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+")
    const key = parts.pop()
    return hs.hotkey.create(parts, key === "enter" ? "return" : key, pressed)
}

function bind() {
    unbind()
    const chords = kernel.chords()
    for (const chord of chords.global) {
        const key = hotkeyOf(chord, () => {
            // The entry chord closes an open launcher, as every launcher's does.
            if (!kernel.press(chord)) return
        })
        if (key?.enable()) globalKeys.push(key)
        else host.alert(`Command Layer: the key ${chord} could not be bound`)
    }
    // Escape is the launcher's own while it is open, so a dismissal the chooser reports
    // after it is known to be a click on another app.
    for (const chord of [...chords.open, "escape"]) {
        if (chords.global.includes(chord)) continue
        const key = hotkeyOf(chord, chord === "escape" ? () => kernel.escape() : () => { kernel.press(chord) })
        if (key) openKeys.push(key)
        else host.log("error", `the key ${chord} could not be bound`)
    }
}

// Loads again when a JSON file of the person says something new.
function watch() {
    const dir = host.userDir()
    if (!hs.fs.isDirectory(dir)) hs.fs.mkdir(dir)
    watcher = hs.fs.createPathWatcher(dir)
    watcher.setCallback(() => {
        settle?.stop()
        settle = hs.timer.doAfter(0.3, () => {
            if (host.userFiles() !== lastRead) load()
        })
    })
    watcher.start()
}
