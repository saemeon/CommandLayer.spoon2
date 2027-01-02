#!/usr/bin/env node
// Checks the files of a person, or a plugin, with Node and without Hammerspoon:
//
//     node check.js <folder> [--plugins] [--json]
//     node check.js --plugin <file> [--json]
//
// The launcher's own kernel reads them, on a host that only reads files: nothing is written, and no
// command and no program runs. The mistakes are those that the launcher shows.

// The types here are those of Hammerspoon, and this file runs in Node.
// @ts-nocheck

"use strict"

const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const process = require("node:process")
const kernelModule = require("./core/kernel.js")
const profiles = require("./host/profiles.js")
const { version } = require("./spoon.json")

const USAGE = `Usage: node check.js <folder> [--plugins] [--json]
       node check.js --plugin <file> [--json]

<folder>   a folder with settings.json, keybindings.json or tasks.json, or the folder of a profile
--plugins  also loads the plugins in the folder, which runs their code. Those of your own launcher
           (~/.config/Hammerspoon2/commandlayer) are always loaded
--plugin   checks what the plugin in this file declares, which runs its code
--json     prints JSON, with the problems as in status.json

It exits with 1 if there is a mistake, and with 2 if there is nothing to check.`

const FILES = ["settings.json", "keybindings.json", "tasks.json"]
const NOT_KNOWN = "the Spoons, programs and permissions of the Mac"
const OWN = path.join(os.homedir(), ".config/Hammerspoon2/commandlayer")

// What a Spoon can bring, as the kernel and the plugins name it when it is not there.
const ABSENT = [
    /there is no (?:command|source|picker|list|presenter|context key|source, command or list) "([^"]+)"/,
    /there is no setting "([^"]+\.[^"]+)"/,
    /"([^"]+\.[^"]+)" is not a setting/,
    /sections: "([^"]+)" is not a source/,
]
// These settings name something that a plugin brings, and the message has only the names there are.
const CHOICES = /^quickOpen\.(?:defaultPicker|iconTheme|ranker|guidePresenter|presenter): (?:must be one of|there is no)/
// What depends on the Mac, or on a part of Hammerspoon that is not here.
const OF_MAC = /is not installed|is not a folder|is there only in Hammerspoon$/

const real = (file) => { try { return fs.realpathSync(file) } catch { return file } }
const list = (folder) => { try { return fs.readdirSync(folder) } catch { return [] } }
const pluginsIn = (folder) => list(folder).filter((name) => name.endsWith(".js")).sort().map((name) => path.join(folder, name))

/**
 * A host that reads files and does nothing else. `missing` gets the services that were asked for and are not here.
 * @param {string} folder
 * @param {string} profile
 * @param {Set<string>} missing
 */
function createHost(folder, profile, missing) {
    const expand = (name) => name === "~" || name.startsWith("~/") ? os.homedir() + name.slice(1) : name
    const attempt = (fn, otherwise) => (name) => { try { return fn(expand(name)) } catch { return otherwise } }
    const draws = (more = {}) => ({ show() {}, update() {}, hide() {}, highlighted: () => 0, ...more })
    /** @type {(() => void)[]} */
    const soon = []
    const host = {
        version, home: os.homedir(), expand, soon,
        presenter: draws(), presenters: { richChooser: draws(), grid: draws({ listsOnly: true }), keyPanel: draws({ keysOnly: true }) },
        now: () => Date.now(), alert() {}, log() {},
        // It never answers, as nothing runs.
        exec: () => new Promise(() => {}),
        hasProgram: () => true,
        after(seconds, fn) { if (seconds === 0) soon.push(fn) },
        fs: {
            read: attempt((name) => fs.readFileSync(name, "utf8"), null),
            exists: attempt((name) => fs.existsSync(name), false),
            isDirectory: attempt((name) => fs.statSync(name).isDirectory(), false),
            list: attempt((name) => fs.readdirSync(name), []),
            modified: attempt((name) => fs.statSync(name).mtimeMs, 0),
        },
        userDir: () => folder,
        readUserFile: (name, of) => host.fs.read(`${folder}/${host.userName(name, of)}`),
    }
    // Which files of a profile count is said there.
    Object.assign(host, profiles(host), { activeProfile: { get: () => profile, set() {} } })
    return new Proxy(host, { get(target, name) { if (!(name in target)) missing.add(String(name)); return target[name] } })
}

/** The function of a plugin's file. A mistake in the file is one of the plugin, as in the launcher. */
function factoryOf(file, missing) {
    return (cl) => {
        missing.clear()
        try {
            const factory = require(file)
            if (typeof factory !== "function") throw new Error("it must export a function")
            return factory(cl)
        } catch (error) {
            const needs = error?.message === "hs is not defined" ? ["hs"] : error instanceof TypeError ? [...missing].map((name) => `cl.host.${name}`) : []
            throw new Error(`${path.basename(file)}: ${error?.message ?? error}${needs.length ? `. It asked for ${needs.join(", ")}, which is there only in Hammerspoon` : ""}`, { cause: error })
        }
    }
}

/**
 * Loads the launcher and says what is wrong.
 * @param {{ folder?: string, profile?: string, plugins?: string[] }} [what] `plugins` are files, beside the shipped ones
 * @returns {{ problems: { source: string, message: string }[], warnings: { source: string, message: string }[], files: string[] }}
 */
function check({ folder = "", profile = "", plugins = [] } = {}) {
    /** @type {Set<string>} */
    const missing = new Set()
    const host = createHost(folder, profile, missing)
    const kernel = kernelModule.create(host)
    for (const file of pluginsIn(path.join(__dirname, "plugins")).filter((each) => !plugins.includes(each))) kernel.use(require(file))
    for (const file of plugins) kernel.use(factoryOf(file, missing))
    const read = (name, of) => folder ? host.readUserFile(name, of) : null
    const isOfProfile = host.userName("settings.json") !== "settings.json"
    const start = (settings) => kernel.start({ settings, defaultSettings: isOfProfile ? read("settings.json", "") : undefined, keybindings: read("keybindings.json") })
    start(read("settings.json"))
    // A plugin that is checked alone is switched on.
    if (!folder) {
        host.soon.length = 0
        start(JSON.stringify(Object.fromEntries(kernel.getPlugins().filter(({ enabled }) => !enabled).map(({ name }) => [`${name}.enabled`, true]))))
    }
    // Some plugins look at their settings once all are loaded. What needs the Mac ends there. The plugin Windows
    // watches the windows before it looks.
    host.windows = { observe() {} }
    for (const fn of host.soon.splice(0)) try { fn() } catch { /* It asked for the Mac. */ }

    // The first part of a name says whose it is, so a Spoon cannot bring one that begins as these do.
    const ids = [...kernel.getPlugins().map(({ name }) => name), ...kernel.getCommands().map(({ id }) => id), ...Object.keys(kernel.settingsSchema().properties)]
    const taken = new Set(ids.map((id) => id.split(".")[0]))
    // The settings `spoons.<Spoon>.<property>` are there for each Spoon.
    const ofSpoon = (name) => /^spoons\.[^.]+\.[^.]+$/.test(name) || !taken.has(name.split(".")[0])
    const isUnsure = ({ message }) => {
        const name = ABSENT.map((form) => form.exec(message)?.[1]).find(Boolean)
        return name ? ofSpoon(name) : CHOICES.test(message) || OF_MAC.test(message)
    }
    const all = kernel.getProblems()
    return {
        problems: all.filter((each) => !isUnsure(each)), warnings: all.filter(isUnsure),
        files: folder ? FILES.filter((name) => host.readUserFile(name) !== null).map((name) => host.userName(name)) : plugins,
    }
}

/** The result for the words after `check.js`, or null when they ask for nothing that can be checked. */
function run(words) {
    const flags = words.filter((word) => word.startsWith("--"))
    const [given, ...more] = words.filter((word) => !word.startsWith("--"))
    if (!given || more.length || flags.some((flag) => !["--json", "--plugin", "--plugins"].includes(flag))) return null
    const target = path.resolve(given)
    if (flags.includes("--plugin")) return fs.existsSync(target) ? { version, ...check({ plugins: [target] }), notLoaded: [], notKnown: NOT_KNOWN } : null
    const isProfile = path.basename(path.dirname(target)) === "profiles"
    const folder = isProfile ? path.dirname(path.dirname(target)) : target
    if (!FILES.some((name) => fs.existsSync(path.join(target, name)))) return null
    const own = pluginsIn(path.join(folder, "plugins"))
    // Their code runs here, so those of another folder wait until somebody asks for them.
    const isTrusted = flags.includes("--plugins") || real(folder) === real(OWN)
    return { version, ...check({ folder, profile: isProfile ? path.basename(target) : "", plugins: isTrusted ? own : [] }), notLoaded: isTrusted ? [] : own.map((file) => path.relative(folder, file)), notKnown: NOT_KNOWN }
}

function textOf({ problems, warnings, files, notLoaded }) {
    const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`
    return [
        ...problems.map(({ source, message }) => `${source}: ${message}`),
        ...warnings.map(({ source, message }) => `warning: ${source}: ${message}`),
        `${count(problems.length, "mistake")} and ${count(warnings.length, "warning")} in ${files.join(", ")}`,
        ...(notLoaded.length ? [`Not loaded: ${notLoaded.join(", ")}. If you trust this code, add --plugins`] : []),
        `Not known here: ${NOT_KNOWN}. What could come from them is a warning`,
    ].join("\n")
}

if (require.main === module) {
    const words = process.argv.slice(2)
    const result = run(words)
    if (!result) console.error(USAGE)
    else console.log(words.includes("--json") ? JSON.stringify(result, null, 2) : textOf(result))
    process.exitCode = !result ? 2 : result.problems.length ? 1 : 0
}

module.exports = { run }
